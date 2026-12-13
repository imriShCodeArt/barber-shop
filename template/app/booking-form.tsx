'use client';

import {
  ActionBar,
  BookingForm as BookingFormView,
  DatePicker,
  Notice,
  ServicePicker,
  StaffPicker,
  TimeSlotPicker,
} from '@clearweb/rails-ui';
import Link from 'next/link';
import { useRef, useState, useTransition, type SubmitEvent } from 'react';

import { AppointmentDetails } from '@/app/_components/appointment-details';
import { Button } from '@/app/_components/ui/button';
import {
  bookAppointment,
  getAvailableTimes,
  prepareGuestBooking,
} from '@/app/actions';
import {
  formatDay,
  formatDuration,
  formatPrice,
  formatTime,
} from '@/app/format';
import type { CustomerAppointmentView } from '@/src/interface-adapters/controllers/booking/customer-appointments.controller';
import type { BookingOptionsView } from '@/src/interface-adapters/controllers/booking/get-booking-options.controller';

const NO_CONNECTION =
  'Could not reach the server. Check your connection and try again.';

type Times =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; times: string[] }
  | { status: 'error'; message: string };

type Booked = {
  appointment: CustomerAppointmentView;
  guestToken?: string;
};

export function BookingForm({
  options,
  accountEmail,
  initialServiceId,
}: {
  options: BookingOptionsView;
  accountEmail?: string;
  initialServiceId?: string;
}) {
  const { services, timeZone, currency, firstDate, lastDate } = options;
  const initialService = services.find(
    (candidate) => candidate.id === initialServiceId,
  );
  const initialStaffMemberId =
    initialService?.staffMembers.length === 1
      ? initialService.staffMembers[0]?.id
      : undefined;

  const [serviceId, setServiceId] = useState(initialService?.id ?? '');
  const [staffMemberId, setStaffMemberId] = useState(
    initialStaffMemberId ?? '',
  );
  const [date, setDate] = useState('');
  const [times, setTimes] = useState<Times>({ status: 'idle' });
  const [startsAt, setStartsAt] = useState('');
  // Keep the key and private link secret together so a retry after a lost
  // response can recover the same appointment and the same working link.
  const bookingAttempt = useRef<{
    requestKey: string;
    guestToken?: Promise<string>;
  }>(undefined);
  // Stays open once a time has been chosen, so that the customer's details
  // survive when the times are loaded again.
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [error, setError] = useState('');
  const [booked, setBooked] = useState<Booked>();
  const [isBooking, startBooking] = useTransition();
  const latestTimesRequest = useRef(0);

  const service = services.find((candidate) => candidate.id === serviceId);
  const staffMember = service?.staffMembers.find(
    (candidate) => candidate.id === staffMemberId,
  );

  function loadTimes(
    nextServiceId: string,
    nextStaffMemberId: string,
    nextDate: string,
  ) {
    const request = ++latestTimesRequest.current;
    bookingAttempt.current = undefined;
    setStartsAt('');
    if (!nextServiceId || !nextStaffMemberId || !nextDate) {
      setTimes({ status: 'idle' });
      return;
    }
    setTimes({ status: 'loading' });
    getAvailableTimes({
      serviceId: nextServiceId,
      staffMemberId: nextStaffMemberId,
      date: nextDate,
    }).then(
      (result) => {
        // An answer to an earlier choice is out of date.
        if (request === latestTimesRequest.current) {
          setTimes(
            result.ok
              ? { status: 'ready', times: result.times }
              : { status: 'error', message: result.error },
          );
        }
      },
      () => {
        if (request === latestTimesRequest.current) {
          setTimes({ status: 'error', message: NO_CONNECTION });
        }
      },
    );
  }

  function chooseService(nextServiceId: string) {
    const next = services.find((candidate) => candidate.id === nextServiceId);
    // Keep the staff member if they also perform the new service. Choose
    // for the customer when only one staff member performs it.
    const nextStaffMemberId =
      next?.staffMembers.length === 1
        ? (next.staffMembers[0]?.id ?? '')
        : next?.staffMembers.some((candidate) => candidate.id === staffMemberId)
          ? staffMemberId
          : '';
    setServiceId(nextServiceId);
    setStaffMemberId(nextStaffMemberId);
    setError('');
    loadTimes(nextServiceId, nextStaffMemberId, date);
  }

  function chooseStaffMember(nextStaffMemberId: string) {
    setStaffMemberId(nextStaffMemberId);
    setError('');
    loadTimes(serviceId, nextStaffMemberId, date);
  }

  function chooseDate(nextDate: string) {
    setDate(nextDate);
    setError('');
    loadTimes(serviceId, staffMemberId, nextDate);
  }

  function chooseTime(nextStartsAt: string) {
    bookingAttempt.current = undefined;
    setStartsAt(nextStartsAt);
    setDetailsOpen(true);
    setError('');
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!service || !staffMember || !startsAt || isBooking) {
      return;
    }
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name') ?? '').trim();
    const email = String(form.get('email') ?? '').trim();
    const phone = String(form.get('phone') ?? '').trim();
    if (!email && !phone) {
      setError(
        'Enter an email address or a phone number, so that we can reach you.',
      );
      return;
    }
    setError('');
    const attempt = (bookingAttempt.current ??= {
      requestKey: crypto.randomUUID(),
    });
    startBooking(async () => {
      try {
        const guestToken = accountEmail
          ? undefined
          : await (attempt.guestToken ??= prepareGuestBooking().catch(
              (error: unknown) => {
                attempt.guestToken = undefined;
                throw error;
              },
            ));
        const result = await bookAppointment({
          serviceId,
          staffMemberId,
          startsAt,
          name,
          email,
          phone,
          requestKey: attempt.requestKey,
          guestToken,
        });
        if (result.ok) {
          setBooked({
            appointment: result.appointment,
            guestToken: result.isGuest ? guestToken : undefined,
          });
        } else {
          setError(result.error);
          if (result.renewGuestToken) {
            attempt.guestToken = undefined;
          }
          if (result.timeGone) {
            loadTimes(serviceId, staffMemberId, date);
          }
        }
      } catch {
        setError(NO_CONNECTION);
      }
    });
  }

  function startAgain() {
    setBooked(undefined);
    setServiceId('');
    setStaffMemberId('');
    setDate('');
    setStartsAt('');
    bookingAttempt.current = undefined;
    setDetailsOpen(false);
    setError('');
    setTimes({ status: 'idle' });
  }

  if (booked) {
    const { appointment, guestToken } = booked;
    const managePath = `/manage/${appointment.id}`;
    return (
      <section
        aria-labelledby="booking-confirmed"
        className="flex flex-col gap-4"
      >
        <Notice tone="success" live="polite">
          <h2
            id="booking-confirmed"
            tabIndex={-1}
            ref={(heading) => heading?.focus()}
            className="text-lg font-semibold focus:outline-none"
          >
            Your appointment is booked
          </h2>
          <p>
            Review the confirmed details below. You can manage the appointment
            without contacting the business.
          </p>
        </Notice>
        <AppointmentDetails appointment={appointment} timeZone={timeZone} />
        {guestToken ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted-foreground">
              Save this private link. Anyone with the link can change or cancel
              this appointment.
            </p>
            <Button asChild>
              {/* Use a browser navigation so the fragment never enters the app router. */}
              <a
                href={`${managePath}#${guestToken}`}
                referrerPolicy="no-referrer"
                rel="noreferrer"
              >
                Manage appointment
              </a>
            </Button>
          </div>
        ) : (
          <Button asChild>
            <Link href={managePath} prefetch={false}>
              Manage appointment
            </Link>
          </Button>
        )}
        <ActionBar>
          <Button type="button" variant="outline" onClick={startAgain}>
            Book another appointment
          </Button>
          {accountEmail && (
            <Button asChild variant="ghost">
              <Link href="/account">View all appointments</Link>
            </Button>
          )}
        </ActionBar>
      </section>
    );
  }

  return (
    <BookingFormView
      onSubmit={handleSubmit}
      pending={isBooking}
      error={error}
      progress={{
        current: !service ? 1 : !staffMember ? 2 : !startsAt ? 3 : 4,
        label: 'Booking progress',
        steps: [
          { label: 'Service', description: 'What would you like to book?' },
          { label: 'Staff', description: 'Who would you like to see?' },
          { label: 'Time', description: 'Choose a day and start time.' },
          { label: 'Review', description: 'Add your details and confirm.' },
        ],
      }}
      contact={
        detailsOpen && times.status !== 'idle'
          ? {
              defaultEmail: accountEmail,
              savedToAccount: Boolean(accountEmail),
              nameMaxLength: 200,
              emailMaxLength: 320,
              phoneMinLength: 5,
              phoneMaxLength: 30,
            }
          : undefined
      }
      summary={
        startsAt && service && staffMember ? (
          <div className="booking-review">
            <strong>Review your appointment</strong>
            <span>
              {service.name} with {staffMember.name}
            </span>
            <span>
              {formatDay(startsAt, timeZone)} at{' '}
              {formatTime(startsAt, timeZone)} ·{' '}
              {formatDuration(service.durationMinutes)}
            </span>
            <span>{formatPrice(service.priceMinor, currency)}</span>
          </div>
        ) : undefined
      }
      messages={{
        contactLegend: 'Your details',
        submit: 'Confirm appointment',
        submitting: 'Confirming…',
      }}
    >
      <ServicePicker
        name="service"
        value={serviceId}
        onChange={chooseService}
        disabled={isBooking}
        options={services.map((candidate) => ({
          value: candidate.id,
          label: candidate.name,
          details: `${formatDuration(candidate.durationMinutes)} · ${formatPrice(candidate.priceMinor, currency)}`,
        }))}
        messages={{ legend: 'Service' }}
      />
      {service && (
        <StaffPicker
          name="staff-member"
          value={staffMemberId}
          onChange={chooseStaffMember}
          disabled={isBooking}
          options={service.staffMembers.map((candidate) => ({
            value: candidate.id,
            label: candidate.name,
          }))}
          messages={{ legend: 'Staff member' }}
        />
      )}
      {service && staffMember && (
        <>
          <DatePicker
            name="date"
            min={firstDate}
            max={lastDate}
            value={date}
            onChange={chooseDate}
            timeZone={timeZone}
            disabled={isBooking}
            messages={{ legend: 'Day', label: 'Day' }}
          />
          <TimeSlotPicker
            name="time"
            value={startsAt}
            onChange={chooseTime}
            disabled={isBooking}
            state={
              times.status === 'ready'
                ? {
                    status: 'ready',
                    options: times.times.map((time) => ({
                      value: time,
                      label: formatTime(time, timeZone),
                    })),
                  }
                : times
            }
            messages={{ legend: 'Time' }}
          />
        </>
      )}
    </BookingFormView>
  );
}
