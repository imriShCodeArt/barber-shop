'use client';

import { ActionBar, Notice } from '@clearweb/rails-ui';
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type SubmitEvent,
} from 'react';

import { AppointmentDetails } from '@/app/_components/appointment-details';
import { Button } from '@/app/_components/ui/button';
import { Input } from '@/app/_components/ui/input';
import { Label } from '@/app/_components/ui/label';
import { formatTime } from '@/app/format';
import type { AppointmentManagementInput } from '@/src/interface-adapters/controllers/booking/customer-appointments.controller';

import {
  cancelAppointment,
  getAppointmentToManage,
  getRescheduleTimes,
  rescheduleAppointment,
  type ManagementDetails,
} from './actions';

const NO_CONNECTION =
  'Could not reach the server. Check your connection and try again.';
const SELECT_STYLE =
  'h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring';

type DetailsResult = Awaited<ReturnType<typeof getAppointmentToManage>>;
type ChangeResult = Awaited<ReturnType<typeof rescheduleAppointment>>;
type TimesResult = Awaited<ReturnType<typeof getRescheduleTimes>>;
type Failure = Extract<DetailsResult, { ok: false }>;

function subscribeToFragment(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

function readFragment() {
  return window.location.hash;
}

function loadingFragment() {
  return undefined;
}

export function ManageAppointment({ id }: { id: string }) {
  // The fragment is private to the browser. Wait until hydration before deciding which
  // credential to use, then send it only in the body of the server action.
  const fragment = useSyncExternalStore<string | undefined>(
    subscribeToFragment,
    readFragment,
    loadingFragment,
  );
  if (fragment === undefined) {
    return <p role="status">Loading appointment…</p>;
  }
  return (
    <AppointmentManager
      key={`${id}:${fragment}`}
      id={id}
      guestToken={fragment ? fragment.slice(1) : undefined}
    />
  );
}

function AppointmentManager({ id, guestToken }: AppointmentManagementInput) {
  const [details, setDetails] = useState<DetailsResult>();
  const [retry, setRetry] = useState(0);
  const [notice, setNotice] = useState<{
    text: string;
    error: boolean;
    staleTimes?: boolean;
  }>();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [isChanging, startChanging] = useTransition();
  const [rescheduleKey, setRescheduleKey] = useState(0);
  const cancelButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let active = true;
    getAppointmentToManage({ id, guestToken }).then(
      (result) => {
        if (active) setDetails(result);
      },
      () => {
        if (active)
          setDetails({ ok: false, error: NO_CONNECTION, reason: 'other' });
      },
    );
    return () => {
      active = false;
    };
  }, [id, guestToken, retry]);

  function change(action: () => Promise<ChangeResult>, successMessage: string) {
    if (isChanging) return;
    setNotice(undefined);
    startChanging(async () => {
      try {
        const result = await action();
        if (result.ok) {
          setDetails((current) =>
            current?.ok
              ? { ok: true, value: { ...current.value, ...result.value } }
              : current,
          );
          setNotice({ text: successMessage, error: false });
          setConfirmCancel(false);
          setRescheduleKey((key) => key + 1);
        } else if (result.reason === 'denied') {
          setDetails(result);
        } else {
          setNotice({
            text: result.error,
            error: true,
            staleTimes: result.reason === 'slot',
          });
        }
      } catch {
        setNotice({ text: NO_CONNECTION, error: true });
      }
    });
  }

  if (!details) {
    return (
      <div role="status" className="grid gap-3">
        <p className="font-medium">Loading appointment…</p>
        <div
          className="h-28 animate-pulse rounded-md bg-muted"
          aria-hidden="true"
        />
      </div>
    );
  }
  if (!details.ok) {
    return (
      <div className="flex flex-col gap-3">
        <Notice tone="error" live="assertive" title="Appointment unavailable">
          <p>{details.error}</p>
        </Notice>
        {details.reason !== 'denied' && (
          <Button
            type="button"
            variant="outline"
            className="self-start"
            onClick={() => {
              setDetails(undefined);
              setRetry((attempt) => attempt + 1);
            }}
          >
            Try again
          </Button>
        )}
      </div>
    );
  }

  const data = details.value;
  return (
    <div className="flex flex-col gap-5">
      <AppointmentDetails
        appointment={data.appointment}
        timeZone={data.timeZone}
        showStatus
      />
      {notice && (
        <Notice
          tone={notice.error ? 'error' : 'success'}
          live={notice.error ? 'assertive' : 'polite'}
        >
          <p>{notice.text}</p>
        </Notice>
      )}
      {data.upcoming && (
        <>
          <RescheduleForm
            key={rescheduleKey}
            data={data}
            disabled={isChanging}
            staleTimes={notice?.staleTimes === true}
            loadTimes={(staffMemberId, localDate) => {
              if (notice?.staleTimes) setNotice(undefined);
              return getRescheduleTimes({
                id,
                guestToken,
                staffMemberId,
                localDate,
              });
            }}
            onDenied={setDetails}
            onSave={(staffMemberId, startsAt) =>
              change(
                () =>
                  rescheduleAppointment({
                    id,
                    guestToken,
                    staffMemberId,
                    startsAt,
                  }),
                'Your appointment has been rescheduled.',
              )
            }
          />
          <div className="flex flex-col gap-3 border-t pt-4">
            <Button
              type="button"
              variant="outline"
              className="self-start text-destructive"
              aria-expanded={confirmCancel}
              aria-controls="cancel-confirmation"
              ref={cancelButton}
              disabled={isChanging}
              onClick={() => setConfirmCancel((open) => !open)}
            >
              Cancel appointment
            </Button>
            <div id="cancel-confirmation">
              {confirmCancel && (
                <Notice tone="warning" title="Confirm cancellation">
                  <p className="text-sm" id="cancel-warning">
                    Cancel this appointment? This cannot be undone.
                  </p>
                  <ActionBar>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isChanging}
                      onClick={() => {
                        setConfirmCancel(false);
                        cancelButton.current?.focus();
                      }}
                    >
                      Keep appointment
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="text-destructive"
                      aria-describedby="cancel-warning"
                      disabled={isChanging}
                      onClick={() =>
                        change(
                          () => cancelAppointment({ id, guestToken }),
                          'Your appointment has been cancelled.',
                        )
                      }
                    >
                      Confirm cancellation
                    </Button>
                  </ActionBar>
                </Notice>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function RescheduleForm({
  data,
  disabled,
  staleTimes,
  loadTimes,
  onDenied,
  onSave,
}: {
  data: ManagementDetails;
  disabled: boolean;
  staleTimes: boolean;
  loadTimes: (staffMemberId: string, localDate: string) => Promise<TimesResult>;
  onDenied: (failure: Failure) => void;
  onSave: (staffMemberId: string, startsAt: string) => void;
}) {
  const [staffMemberId, setStaffMemberId] = useState(
    data.staffMembers.some(({ id }) => id === data.appointment.staffMemberId)
      ? data.appointment.staffMemberId
      : (data.staffMembers[0]?.id ?? ''),
  );
  const [localDate, setLocalDate] = useState('');
  const [times, setTimes] = useState<TimesResult>();
  const [startsAt, setStartsAt] = useState('');
  const [isLoading, startLoading] = useTransition();

  function clearTimes() {
    setTimes(undefined);
    setStartsAt('');
  }

  function showTimes(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || isLoading || !staffMemberId || !localDate) return;
    clearTimes();
    startLoading(async () => {
      try {
        const result = await loadTimes(staffMemberId, localDate);
        if (!result.ok && result.reason === 'denied') {
          onDenied(result);
        } else {
          setTimes(result);
        }
      } catch {
        setTimes({ ok: false, error: NO_CONNECTION, reason: 'other' });
      }
    });
  }

  return (
    <section
      aria-labelledby="reschedule-heading"
      className="flex flex-col gap-3 border-t pt-4"
    >
      <h2 id="reschedule-heading" className="text-lg font-semibold">
        Reschedule appointment
      </h2>
      {data.staffMembers.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          This service cannot currently be rescheduled online.
        </p>
      ) : (
        <>
          <form onSubmit={showTimes}>
            <fieldset
              disabled={disabled || isLoading}
              className="flex flex-col gap-3"
            >
              <legend className="sr-only">Choose a staff member and day</legend>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="reschedule-staff">Staff member</Label>
                <select
                  id="reschedule-staff"
                  className={SELECT_STYLE}
                  value={staffMemberId}
                  onChange={(event) => {
                    setStaffMemberId(event.target.value);
                    clearTimes();
                  }}
                  required
                >
                  {data.staffMembers.map((staff) => (
                    <option key={staff.id} value={staff.id}>
                      {staff.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="reschedule-date">New day</Label>
                <Input
                  id="reschedule-date"
                  type="date"
                  min={data.firstDate}
                  max={data.lastDate}
                  value={localDate}
                  onChange={(event) => {
                    setLocalDate(event.target.value);
                    clearTimes();
                  }}
                  aria-describedby="reschedule-time-zone"
                  required
                />
                <p
                  id="reschedule-time-zone"
                  className="text-xs text-muted-foreground"
                >
                  Days and times are in the business&apos;s time zone (
                  {data.timeZone}).
                </p>
              </div>
              <Button type="submit" variant="outline" className="self-start">
                Show available times
              </Button>
            </fieldset>
          </form>
          <p
            role="status"
            className="text-sm text-muted-foreground empty:hidden"
          >
            {isLoading
              ? 'Loading the free times…'
              : !staleTimes && times?.ok
                ? times.value.length
                  ? 'Free times are ready.'
                  : 'No times are free on this day. Try another day.'
                : ''}
          </p>
          {times && !times.ok && (
            <p role="alert" className="text-sm text-destructive">
              {times.error}
            </p>
          )}
          {!staleTimes && times?.ok && times.value.length > 0 && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (!disabled && startsAt) onSave(staffMemberId, startsAt);
              }}
            >
              <fieldset disabled={disabled} className="flex flex-col gap-3">
                <legend className="sr-only">Choose a free time</legend>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="reschedule-time">New time</Label>
                  <select
                    id="reschedule-time"
                    className={SELECT_STYLE}
                    value={startsAt}
                    onChange={(event) => setStartsAt(event.target.value)}
                    required
                  >
                    <option value="">Select a time</option>
                    {times.value.map((time) => (
                      <option key={time} value={time}>
                        {formatTime(time, data.timeZone)}
                      </option>
                    ))}
                  </select>
                </div>
                <Button
                  type="submit"
                  className="self-start"
                  disabled={!startsAt}
                >
                  Save new time
                </Button>
              </fieldset>
            </form>
          )}
        </>
      )}
    </section>
  );
}
