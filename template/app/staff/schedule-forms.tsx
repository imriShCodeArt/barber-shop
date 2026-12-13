import type { ScheduleEntry } from '@clearweb/rails-ui';
import Link from 'next/link';

import { getMessages } from '@/app/_lib/i18n';
import { Button } from '@/app/_components/ui/button';
import { Input } from '@/app/_components/ui/input';
import { formatDuration, formatPrice } from '@/app/format';
import type { Locale } from '@/config';
import type {
  StaffAppointmentView,
  StaffSettingsView,
} from '@/src/interface-adapters/controllers/staff/staff.controller';

import { book, reschedule, updateStatus } from './actions';
import { displayInterval, localDateTime } from './staff-display';
import { StaffForm } from './staff-form';
import { Field, StaffSelect } from './staff-ui';

export function StaffBookingForm({
  services,
  staff,
  currency,
  locale = 'he',
}: {
  services: StaffSettingsView['services'];
  staff: StaffSettingsView['staff'];
  currency: string;
  locale?: Locale;
}) {
  const messages = getMessages(locale);
  const walkIn = messages.staff.walkIn;
  const options = services
    .filter((service) => service.offered)
    .map((service) => ({
      service,
      members: staff.filter(
        (member) =>
          member.active &&
          member.bookable &&
          member.serviceIds.includes(service.id),
      ),
    }))
    .filter(({ members }) => members.length > 0);

  if (!options.length) {
    return (
      <p className="text-sm text-muted-foreground">
        {walkIn.emptyBefore}
        <Link href="/staff/settings" className="underline underline-offset-4">
          {walkIn.emptyLink}
        </Link>
        {walkIn.emptyAfter}
      </p>
    );
  }

  const duration = messages.format.duration;
  return (
    <StaffForm
      action={book}
      submitLabel={walkIn.submit}
      resetOnSuccess
      initialRequestKey={crypto.randomUUID()}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={walkIn.serviceAndStaff}>
          <StaffSelect name="serviceAndStaff" defaultValue="" required>
            <option value="" disabled>
              {walkIn.choose}
            </option>
            {options.map(({ service, members }) => (
              <optgroup
                key={service.id}
                label={`${service.name} · ${formatDuration(service.durationMinutes, duration)} · ${formatPrice(service.priceMinor, currency, locale)}`}
              >
                {members.map((member) => (
                  <option key={member.id} value={`${service.id}:${member.id}`}>
                    {walkIn.with(service.name, member.name)}
                  </option>
                ))}
              </optgroup>
            ))}
          </StaffSelect>
        </Field>
        <Field label={walkIn.startTime}>
          <Input name="startsAt" type="datetime-local" required />
        </Field>
        <Field label={walkIn.customerName}>
          <Input name="name" maxLength={200} required />
        </Field>
        <Field label={walkIn.customerPhone}>
          <Input name="phone" type="tel" maxLength={30} />
        </Field>
        <Field label={walkIn.customerEmail}>
          <Input name="email" type="email" maxLength={320} />
        </Field>
      </div>
    </StaffForm>
  );
}

const STATUS_TONES = {
  confirmed: 'neutral',
  cancelled: 'danger',
  completed: 'success',
  no_show: 'warning',
} as const;

export function scheduleEntries(
  appointments: StaffAppointmentView[],
  staff: StaffSettingsView['staff'],
  timeZone: string,
  locale: Locale = 'he',
): ScheduleEntry[] {
  const messages = getMessages(locale);
  return appointments.map((appointment) => ({
    id: appointment.id,
    anchorId: `appointment-${appointment.id}`,
    serviceName: appointment.serviceName,
    customerName: appointment.customer.name,
    staffName: appointment.staffName,
    timeLabel: displayInterval(
      appointment.startsAt,
      appointment.endsAt,
      timeZone,
    ),
    termsLabel: `${formatDuration(appointment.durationMinutes, messages.format.duration)} · ${formatPrice(appointment.priceMinor, appointment.currency, locale)}`,
    statusLabel:
      messages.appointmentStatus[
        appointment.status === 'no_show' ? 'no-show' : appointment.status
      ],
    statusTone: STATUS_TONES[appointment.status],
    phone: appointment.customer.phone,
    email: appointment.customer.email,
    actions: appointment.status === 'confirmed' && (
      <ScheduleActions
        appointment={appointment}
        staff={staff}
        timeZone={timeZone}
        locale={locale}
      />
    ),
  }));
}

function ScheduleActions({
  appointment,
  staff,
  timeZone,
  locale,
}: {
  appointment: StaffAppointmentView;
  staff: StaffSettingsView['staff'];
  timeZone: string;
  locale: Locale;
}) {
  const schedule = getMessages(locale).staff.schedule;
  const { id, startsAt, staffName, staffMemberId, serviceId } = appointment;
  const rescheduleStaff = staff.filter(
    (member) =>
      member.id === staffMemberId ||
      (member.active &&
        member.bookable &&
        member.serviceIds.includes(serviceId)),
  );
  return (
    <>
      <details className="rounded-md border p-3">
        <summary className="cursor-pointer text-sm font-medium">
          {schedule.reschedule}
        </summary>
        <div className="mt-3">
          <StaffForm
            action={reschedule}
            submitLabel={schedule.saveTime}
            announceSuccess
          >
            <input type="hidden" name="id" value={id} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={schedule.newStartTime}>
                <Input
                  key={startsAt}
                  name="startsAt"
                  type="datetime-local"
                  defaultValue={localDateTime(startsAt, timeZone)}
                  required
                />
              </Field>
              <Field label={schedule.staffLabel}>
                <StaffSelect
                  key={staffMemberId}
                  name="staffMemberId"
                  defaultValue={staffMemberId}
                  required
                >
                  {!rescheduleStaff.some(
                    (member) => member.id === staffMemberId,
                  ) && <option value={staffMemberId}>{staffName}</option>}
                  {rescheduleStaff.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.name}
                    </option>
                  ))}
                </StaffSelect>
              </Field>
            </div>
          </StaffForm>
        </div>
      </details>
      <StaffForm action={updateStatus} announceSuccess>
        <input type="hidden" name="id" value={id} />
        <div className="flex flex-wrap gap-2">
          <Button
            type="submit"
            name="status"
            value="cancelled"
            variant="outline"
            size="sm"
          >
            {schedule.cancel}
          </Button>
          <Button
            type="submit"
            name="status"
            value="completed"
            variant="outline"
            size="sm"
          >
            {schedule.markCompleted}
          </Button>
          <Button
            type="submit"
            name="status"
            value="no_show"
            variant="outline"
            size="sm"
          >
            {schedule.markNoShow}
          </Button>
        </div>
      </StaffForm>
    </>
  );
}
