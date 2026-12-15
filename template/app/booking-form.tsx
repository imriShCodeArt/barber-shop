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

import { getMessages } from '@/app/_lib/i18n';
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
import type { Locale } from '@/config';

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
  initialStaffId,
  entry = 'service',
  locale,
}: {
  options: BookingOptionsView;
  accountEmail?: string;
  initialServiceId?: string;
  initialStaffId?: string;
  entry?: 'service' | 'provider';
  locale: Locale;
}) {
  const { services, timeZone, currency, firstDate, lastDate } = options;
  // Load the catalog here. Message helpers are functions, so they cannot
  // cross the server-to-client boundary as props.
  const m = getMessages(locale);
  const bf = m.bookingForm;
  const lockedProvider =
    entry === 'provider' && initialStaffId
      ? services
          .flatMap((service) => service.staffMembers)
          .find((member) => member.id === initialStaffId)
      : undefined;
  const offeredServices = lockedProvider
    ? services.filter((service) =>
        service.staffMembers.some((member) => member.id === lockedProvider.id),
      )
    : services;
  const initialService = offeredServices.find(
    (candidate) => candidate.id === initialServiceId,
  );
  const initialStaffMemberId =
    lockedProvider?.id ??
    (initialService?.staffMembers.length === 1
      ? initialService.staffMembers[0]?.id
      : undefined);

  const [serviceId, setServiceId] = useState(initialService?.id ?? '');
  const [staffMemberId, setStaffMemberId] = useState(
    initialStaffMemberId ?? '',
  );
  const [date, setDate] = useState('');
  const [times, setTimes] = useState<Times>({ status: 'idle' });
  const [startsAt, setStartsAt] = useState('');
  const bookingAttempt = useRef<{
    requestKey: string;
    guestToken?: Promise<string>;
  }>(undefined);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [error, setError] = useState('');
  const [booked, setBooked] = useState<Booked>();
  const [isBooking, startBooking] = useTransition();
  const latestTimesRequest = useRef(0);

  const service = offeredServices.find(
    (candidate) => candidate.id === serviceId,
  );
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
          setTimes({ status: 'error', message: bf.noConnection });
        }
      },
    );
  }

  function chooseService(nextServiceId: string) {
    const next = offeredServices.find(
      (candidate) => candidate.id === nextServiceId,
    );
    const nextStaffMemberId = lockedProvider
      ? lockedProvider.id
      : next?.staffMembers.length === 1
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
      setError(bf.contactRequired);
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
        setError(bf.noConnection);
      }
    });
  }

  function startAgain() {
    setBooked(undefined);
    setServiceId('');
    setStaffMemberId(lockedProvider?.id ?? '');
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
            {bf.confirmed.title}
          </h2>
          <p>{bf.confirmed.description}</p>
        </Notice>
        <AppointmentDetails
          appointment={appointment}
          timeZone={timeZone}
          locale={locale}
        />
        {guestToken ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted-foreground">
              {bf.confirmed.guestLinkNote}
            </p>
            <Button asChild>
              <a
                href={`${managePath}#${guestToken}`}
                referrerPolicy="no-referrer"
                rel="noreferrer"
              >
                {bf.confirmed.manage}
              </a>
            </Button>
          </div>
        ) : (
          <Button asChild>
            <Link href={managePath} prefetch={false}>
              {bf.confirmed.manage}
            </Link>
          </Button>
        )}
        <ActionBar>
          <Button type="button" variant="outline" onClick={startAgain}>
            {bf.confirmed.bookAnother}
          </Button>
          {accountEmail && (
            <Button asChild variant="ghost">
              <Link href="/account">{bf.confirmed.viewAll}</Link>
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
        current: lockedProvider
          ? !service
            ? 2
            : !startsAt
              ? 3
              : 4
          : !service
            ? 1
            : !staffMember
              ? 2
              : !startsAt
                ? 3
                : 4,
        label: bf.progress.label,
        steps: lockedProvider
          ? [
              bf.progress.steps[1]!,
              bf.progress.steps[0]!,
              bf.progress.steps[2]!,
              bf.progress.steps[3]!,
            ]
          : bf.progress.steps,
        messages: {
          step: bf.progress.step,
          complete: bf.progress.complete,
          current: bf.progress.current,
        },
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
            <strong>{bf.summary.title}</strong>
            <span>{bf.summary.with(service.name, staffMember.name)}</span>
            <span>
              {formatDay(startsAt, timeZone, locale)} {bf.summary.at}{' '}
              {formatTime(startsAt, timeZone, locale)}
              {bf.summary.separator}
              {formatDuration(service.durationMinutes, m.format.duration)}
            </span>
            <span>{formatPrice(service.priceMinor, currency, locale)}</span>
          </div>
        ) : undefined
      }
      messages={{
        contactLegend: bf.contact.legend,
        nameLabel: bf.contact.name,
        emailLabel: bf.contact.email,
        phoneLabel: bf.contact.phone,
        contactNote: bf.contact.note,
        accountNote: bf.contact.accountNote,
        submit: bf.submit,
        submitting: bf.submitting,
      }}
    >
      {lockedProvider && <p>{bf.withProvider(lockedProvider.name)}</p>}
      <ServicePicker
        name="service"
        value={serviceId}
        onChange={chooseService}
        disabled={isBooking}
        options={offeredServices.map((candidate) => ({
          value: candidate.id,
          label: candidate.name,
          details:
            formatDuration(candidate.durationMinutes, m.format.duration) +
            bf.summary.separator +
            formatPrice(candidate.priceMinor, currency, locale),
        }))}
        messages={{ legend: bf.pickers.service }}
      />
      {!lockedProvider && service && (
        <StaffPicker
          name="staff-member"
          value={staffMemberId}
          onChange={chooseStaffMember}
          disabled={isBooking}
          options={service.staffMembers.map((candidate) => ({
            value: candidate.id,
            label: candidate.name,
          }))}
          messages={{ legend: bf.pickers.staff }}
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
            messages={{
              legend: bf.pickers.day,
              label: bf.pickers.day,
              timeZoneNote: bf.pickers.timeZoneNote,
            }}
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
                      label: formatTime(time, timeZone, locale),
                    })),
                  }
                : times
            }
            messages={{
              legend: bf.pickers.time,
              loading: bf.pickers.loading,
              empty: bf.pickers.empty,
              available: bf.pickers.available,
            }}
          />
        </>
      )}
    </BookingFormView>
  );
}
