'use client';

import { ActionBar, Notice } from '@clearweb/rails-ui';
import Link from 'next/link';
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type SubmitEvent,
} from 'react';

import { getMessages, type Messages } from '@/app/_lib/i18n';
import { AppointmentDetails } from '@/app/_components/appointment-details';
import { Button } from '@/app/_components/ui/button';
import { Input } from '@/app/_components/ui/input';
import { Label } from '@/app/_components/ui/label';
import { formatTime } from '@/app/format';
import type { Locale } from '@/config';
import type { AppointmentManagementInput } from '@/src/interface-adapters/controllers/booking/customer-appointments.controller';

import {
  cancelAppointment,
  claimAppointment,
  getAppointmentToManage,
  getRescheduleTimes,
  rescheduleAppointment,
  type ManagementDetails,
} from './actions';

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

export function ManageAppointment({
  id,
  locale,
  signedIn,
}: {
  id: string;
  locale: Locale;
  signedIn: boolean;
}) {
  const m = getMessages(locale).manage;
  const fragment = useSyncExternalStore<string | undefined>(
    subscribeToFragment,
    readFragment,
    loadingFragment,
  );
  if (fragment === undefined) {
    return <p role="status">{m.loading}</p>;
  }
  return (
    <AppointmentManager
      key={`${id}:${fragment}`}
      id={id}
      guestToken={fragment ? fragment.slice(1) : undefined}
      locale={locale}
      signedIn={signedIn}
      m={m}
    />
  );
}

function AppointmentManager({
  id,
  guestToken,
  locale,
  signedIn,
  m,
}: AppointmentManagementInput & {
  locale: Locale;
  signedIn: boolean;
  m: Messages['manage'];
}) {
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
          setDetails({ ok: false, error: m.loading, reason: 'other' });
      },
    );
    return () => {
      active = false;
    };
  }, [id, guestToken, retry, m.loading]);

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
        setNotice({ text: m.loading, error: true });
      }
    });
  }

  if (!details) {
    return (
      <div role="status" className="grid gap-3">
        <p className="font-medium">{m.loading}</p>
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
        <Notice tone="error" live="assertive" title={m.unavailableTitle}>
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
            {m.tryAgain}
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
        locale={locale}
      />
      {notice && (
        <Notice
          tone={notice.error ? 'error' : 'success'}
          live={notice.error ? 'assertive' : 'polite'}
        >
          <p>{notice.text}</p>
        </Notice>
      )}
      {guestToken ? (
        <ClaimVisit
          signedIn={signedIn}
          disabled={isChanging}
          m={m}
          onClaim={() =>
            change(() => claimAppointment({ id, guestToken }), m.claim.saved)
          }
        />
      ) : null}
      {data.upcoming && (
        <>
          <RescheduleForm
            key={rescheduleKey}
            data={data}
            disabled={isChanging}
            staleTimes={notice?.staleTimes === true}
            locale={locale}
            m={m}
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
                m.rescheduled,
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
              {m.cancel.button}
            </Button>
            <div id="cancel-confirmation">
              {confirmCancel && (
                <Notice tone="warning" title={m.cancel.confirmTitle}>
                  <p className="text-sm" id="cancel-warning">
                    {m.cancel.confirmText}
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
                      {m.cancel.keep}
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
                          m.cancelled,
                        )
                      }
                    >
                      {m.cancel.confirm}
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

function ClaimVisit({
  signedIn,
  disabled,
  m,
  onClaim,
}: {
  signedIn: boolean;
  disabled: boolean;
  m: Messages['manage'];
  onClaim: () => void;
}) {
  const [open, setOpen] = useState(false);
  if (!signedIn) {
    return (
      <section className="flex flex-col gap-3 border-t pt-4">
        <p className="text-sm text-muted-foreground">{m.claim.signIn}</p>
        <Button asChild variant="outline" className="self-start">
          <Link href="/sign-in">{m.claim.signInAction}</Link>
        </Button>
      </section>
    );
  }
  return (
    <section className="flex flex-col gap-3 border-t pt-4">
      <Button
        type="button"
        variant="outline"
        className="self-start"
        aria-expanded={open}
        aria-controls="claim-confirmation"
        disabled={disabled}
        onClick={() => setOpen((value) => !value)}
      >
        {m.claim.save}
      </Button>
      <div id="claim-confirmation">
        {open ? (
          <Notice tone="info" title={m.claim.confirmTitle}>
            <p className="text-sm" id="claim-warning">
              {m.claim.confirmText}
            </p>
            <ActionBar>
              <Button
                type="button"
                variant="outline"
                disabled={disabled}
                onClick={() => setOpen(false)}
              >
                {m.claim.dismiss}
              </Button>
              <Button
                type="button"
                aria-describedby="claim-warning"
                disabled={disabled}
                onClick={() => {
                  setOpen(false);
                  onClaim();
                }}
              >
                {m.claim.confirm}
              </Button>
            </ActionBar>
          </Notice>
        ) : null}
      </div>
    </section>
  );
}

function RescheduleForm({
  data,
  disabled,
  staleTimes,
  locale,
  m,
  loadTimes,
  onDenied,
  onSave,
}: {
  data: ManagementDetails;
  disabled: boolean;
  staleTimes: boolean;
  locale: Locale;
  m: Messages['manage'];
  loadTimes: (staffMemberId: string, localDate: string) => Promise<TimesResult>;
  onDenied: (failure: Failure) => void;
  onSave: (staffMemberId: string, startsAt: string) => void;
}) {
  const rs = m.reschedule;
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
        setTimes({ ok: false, error: rs.noTimes, reason: 'other' });
      }
    });
  }

  return (
    <section
      aria-labelledby="reschedule-heading"
      className="flex flex-col gap-3 border-t pt-4"
    >
      <h2 id="reschedule-heading" className="text-lg font-semibold">
        {rs.title}
      </h2>
      {data.staffMembers.length === 0 ? (
        <p className="text-sm text-muted-foreground">{rs.noStaff}</p>
      ) : (
        <>
          <form onSubmit={showTimes}>
            <fieldset
              disabled={disabled || isLoading}
              className="flex flex-col gap-3"
            >
              <legend className="sr-only">{rs.srLegend}</legend>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="reschedule-staff">{rs.staffMember}</Label>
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
                <Label htmlFor="reschedule-date">{rs.newDay}</Label>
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
                  {rs.timeZoneNote(data.timeZone)}
                </p>
              </div>
              <Button type="submit" variant="outline" className="self-start">
                {rs.showTimes}
              </Button>
            </fieldset>
          </form>
          <p
            role="status"
            className="text-sm text-muted-foreground empty:hidden"
          >
            {isLoading
              ? rs.loadingTimes
              : !staleTimes && times?.ok
                ? times.value.length
                  ? rs.ready
                  : rs.noTimes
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
                <legend className="sr-only">{rs.newTime}</legend>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="reschedule-time">{rs.newTime}</Label>
                  <select
                    id="reschedule-time"
                    className={SELECT_STYLE}
                    value={startsAt}
                    onChange={(event) => setStartsAt(event.target.value)}
                    required
                  >
                    <option value="">{rs.selectTime}</option>
                    {times.value.map((time) => (
                      <option key={time} value={time}>
                        {formatTime(time, data.timeZone, locale)}
                      </option>
                    ))}
                  </select>
                </div>
                <Button
                  type="submit"
                  className="self-start"
                  disabled={!startsAt}
                >
                  {rs.save}
                </Button>
              </fieldset>
            </form>
          )}
        </>
      )}
    </section>
  );
}
