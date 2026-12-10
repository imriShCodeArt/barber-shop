import Link from 'next/link';

import { Button } from '@/app/_components/ui/button';
import { Input } from '@/app/_components/ui/input';
import { formatDuration, formatPrice } from '@/app/format';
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
}: {
  services: StaffSettingsView['services'];
  staff: StaffSettingsView['staff'];
  currency: string;
}) {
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
        Add an offered service and assign it to an active, bookable staff member
        in{' '}
        <Link href="/staff/settings" className="underline underline-offset-4">
          settings
        </Link>{' '}
        to take bookings.
      </p>
    );
  }

  return (
    <StaffForm
      action={book}
      submitLabel="Book appointment"
      resetOnSuccess
      initialRequestKey={crypto.randomUUID()}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Service and staff member">
          <StaffSelect name="serviceAndStaff" defaultValue="" required>
            <option value="" disabled>
              Choose a service and staff member
            </option>
            {options.map(({ service, members }) => (
              <optgroup
                key={service.id}
                label={`${service.name} · ${formatDuration(service.durationMinutes)} · ${formatPrice(service.priceMinor, currency)}`}
              >
                {members.map((member) => (
                  <option key={member.id} value={`${service.id}:${member.id}`}>
                    {service.name} with {member.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </StaffSelect>
        </Field>
        <Field label="Start time">
          <Input name="startsAt" type="datetime-local" required />
        </Field>
        <Field label="Customer name">
          <Input name="name" maxLength={200} required />
        </Field>
        <Field label="Customer phone">
          <Input name="phone" type="tel" maxLength={30} />
        </Field>
        <Field label="Customer email">
          <Input name="email" type="email" maxLength={320} />
        </Field>
      </div>
    </StaffForm>
  );
}

const STATUS_LABELS: Record<StaffAppointmentView['status'], string> = {
  confirmed: 'Confirmed',
  cancelled: 'Cancelled',
  completed: 'Completed',
  no_show: 'No-show',
};

export function ScheduleAppointments({
  appointments,
  staff,
  timeZone,
}: {
  appointments: StaffAppointmentView[];
  staff: StaffSettingsView['staff'];
  timeZone: string;
}) {
  if (!appointments.length) {
    return (
      <p className="text-sm text-muted-foreground">
        No appointments match this day and staff filter.
      </p>
    );
  }

  return (
    <ol className="grid gap-3">
      {appointments.map((appointment) => {
        const {
          id,
          customer,
          staffName,
          serviceName,
          startsAt,
          endsAt,
          status,
        } = appointment;
        const rescheduleStaff = staff.filter(
          (member) =>
            member.id === appointment.staffMemberId ||
            (member.active &&
              member.bookable &&
              member.serviceIds.includes(appointment.serviceId)),
        );
        return (
          <li
            key={id}
            id={`appointment-${id}`}
            tabIndex={-1}
            className="scroll-mt-4 space-y-3 rounded-md border p-4 target:border-ring"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-semibold">
                  {serviceName} · {customer.name}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {displayInterval(startsAt, endsAt, timeZone)} · {staffName}
                </p>
                <p className="text-sm text-muted-foreground">
                  {formatDuration(appointment.durationMinutes)} ·{' '}
                  {formatPrice(appointment.priceMinor, appointment.currency)}
                </p>
              </div>
              <p className="rounded-md bg-muted px-2 py-1 text-sm">
                {STATUS_LABELS[status]}
              </p>
            </div>
            {(customer.phone || customer.email) && (
              <p className="flex flex-wrap gap-x-3 break-all text-sm">
                {customer.phone && <span>Phone: {customer.phone}</span>}
                {customer.email && <span>Email: {customer.email}</span>}
              </p>
            )}
            {status === 'confirmed' && (
              <>
                <details className="rounded-md border p-3">
                  <summary className="cursor-pointer text-sm font-medium">
                    Reschedule
                  </summary>
                  <div className="mt-3">
                    <StaffForm
                      action={reschedule}
                      submitLabel="Save new time"
                      announceSuccess
                    >
                      <input type="hidden" name="id" value={id} />
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Field label="New start time">
                          <Input
                            key={startsAt}
                            name="startsAt"
                            type="datetime-local"
                            defaultValue={localDateTime(startsAt, timeZone)}
                            required
                          />
                        </Field>
                        <Field label="Staff member">
                          <StaffSelect
                            key={appointment.staffMemberId}
                            name="staffMemberId"
                            defaultValue={appointment.staffMemberId}
                            required
                          >
                            {!rescheduleStaff.some(
                              (member) =>
                                member.id === appointment.staffMemberId,
                            ) && (
                              <option value={appointment.staffMemberId}>
                                {staffName}
                              </option>
                            )}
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
                      Cancel appointment
                    </Button>
                    <Button
                      type="submit"
                      name="status"
                      value="completed"
                      variant="outline"
                      size="sm"
                    >
                      Mark completed
                    </Button>
                    <Button
                      type="submit"
                      name="status"
                      value="no_show"
                      variant="outline"
                      size="sm"
                    >
                      Mark no-show
                    </Button>
                  </div>
                </StaffForm>
              </>
            )}
          </li>
        );
      })}
    </ol>
  );
}
