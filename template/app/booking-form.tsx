'use client';

import Link from 'next/link';
import {
  useRef,
  useState,
  useTransition,
  type ReactNode,
  type SubmitEvent,
} from 'react';

import { AppointmentDetails } from '@/app/_components/appointment-details';
import { Button } from '@/app/_components/ui/button';
import { Input } from '@/app/_components/ui/input';
import { Label } from '@/app/_components/ui/label';
import { cn } from '@/app/_components/utils';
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

function Step({
  legend,
  disabled,
  children,
}: {
  legend: string;
  disabled: boolean;
  children: ReactNode;
}) {
  return (
    <fieldset disabled={disabled} className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-semibold">{legend}</legend>
      {children}
    </fieldset>
  );
}

/** A radio button drawn as a tile. The whole tile can be clicked. */
function Choice({
  name,
  value,
  checked,
  onChoose,
  className,
  children,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChoose: (value: string) => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-center justify-between gap-3 rounded-md border border-input px-3 py-2 text-sm hover:bg-accent has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2 has-focus-visible:ring-offset-background',
        className,
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onChoose(value)}
        className="sr-only"
      />
      {children}
    </label>
  );
}

export function BookingForm({
  options,
  accountEmail,
}: {
  options: BookingOptionsView;
  accountEmail?: string;
}) {
  const { services, timeZone, currency, firstDate, lastDate } = options;

  const [serviceId, setServiceId] = useState('');
  const [staffMemberId, setStaffMemberId] = useState('');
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
        <h2
          id="booking-confirmed"
          tabIndex={-1}
          ref={(heading) => heading?.focus()}
          className="text-lg font-semibold text-success focus:outline-none"
        >
          Your appointment is booked
        </h2>
        <AppointmentDetails appointment={appointment} timeZone={timeZone} />
        {guestToken ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted-foreground">
              Save this private link. Anyone with the link can change or cancel
              this appointment.
            </p>
            <Button asChild className="self-start">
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
          <Button asChild className="self-start">
            <Link href={managePath} prefetch={false}>
              Manage appointment
            </Link>
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          onClick={startAgain}
          className="self-start"
        >
          Book another appointment
        </Button>
      </section>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <Step legend="1. Service" disabled={isBooking}>
        {services.map((candidate) => (
          <Choice
            key={candidate.id}
            name="service"
            value={candidate.id}
            checked={candidate.id === serviceId}
            onChoose={chooseService}
          >
            <span className="font-medium">{candidate.name}</span>
            <span className="text-right opacity-80">
              {formatDuration(candidate.durationMinutes)} ·{' '}
              {formatPrice(candidate.priceMinor, currency)}
            </span>
          </Choice>
        ))}
      </Step>

      {service && (
        <Step legend="2. Staff member" disabled={isBooking}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {service.staffMembers.map((candidate) => (
              <Choice
                key={candidate.id}
                name="staff-member"
                value={candidate.id}
                checked={candidate.id === staffMemberId}
                onChoose={chooseStaffMember}
                className="justify-center font-medium"
              >
                {candidate.name}
              </Choice>
            ))}
          </div>
        </Step>
      )}

      {service && staffMember && (
        <Step legend="3. Day" disabled={isBooking}>
          <Label htmlFor="date" className="sr-only">
            Day
          </Label>
          <Input
            id="date"
            type="date"
            min={firstDate}
            max={lastDate}
            value={date}
            onChange={(event) => chooseDate(event.target.value)}
            aria-describedby="time-zone-note"
            className="w-fit"
          />
          <p id="time-zone-note" className="text-xs text-muted-foreground">
            Days and times are in the business&apos;s time zone ({timeZone}).
          </p>
        </Step>
      )}

      {times.status !== 'idle' && (
        <Step legend="4. Time" disabled={isBooking}>
          <div aria-live="polite" className="contents">
            {times.status === 'loading' && (
              <p className="text-sm text-muted-foreground">
                Loading the free times…
              </p>
            )}
            {times.status === 'error' && (
              <p className="text-sm text-destructive">{times.message}</p>
            )}
            {times.status === 'ready' && times.times.length === 0 && (
              <p className="text-sm text-muted-foreground">
                No times are free on this day. Try another day.
              </p>
            )}
          </div>
          {times.status === 'ready' && times.times.length > 0 && (
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
              {times.times.map((time) => (
                <Choice
                  key={time}
                  name="time"
                  value={time}
                  checked={time === startsAt}
                  onChoose={chooseTime}
                  className="justify-center tabular-nums"
                >
                  {formatTime(time, timeZone)}
                </Choice>
              ))}
            </div>
          )}
        </Step>
      )}

      {detailsOpen && times.status !== 'idle' && (
        <Step legend="5. Your details" disabled={isBooking}>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              name="name"
              autoComplete="name"
              required
              maxLength={200}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              defaultValue={accountEmail}
              maxLength={320}
              aria-describedby="contact-note"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="phone">Phone</Label>
            <Input
              id="phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              minLength={5}
              maxLength={30}
              aria-describedby="contact-note"
            />
          </div>
          <p id="contact-note" className="text-xs text-muted-foreground">
            Give an email address, a phone number, or both.
          </p>
          {accountEmail && (
            <p className="text-xs text-muted-foreground">
              This appointment will be saved to your account.
            </p>
          )}
        </Step>
      )}

      <p role="alert" className="text-sm text-destructive empty:hidden">
        {error}
      </p>

      {startsAt && service && staffMember && (
        <div className="flex flex-col gap-2">
          <p className="text-sm">
            {service.name} with {staffMember.name} on{' '}
            {formatDay(startsAt, timeZone)} at {formatTime(startsAt, timeZone)},{' '}
            {formatPrice(service.priceMinor, currency)}.
          </p>
          <Button type="submit" disabled={isBooking}>
            {isBooking ? 'Booking…' : 'Book appointment'}
          </Button>
        </div>
      )}
    </form>
  );
}
