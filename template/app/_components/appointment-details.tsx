import {
  formatDay,
  formatDuration,
  formatPrice,
  formatTime,
} from '@/app/format';
import type { CustomerAppointmentView } from '@/src/interface-adapters/controllers/booking/customer-appointments.controller';

const STATUS_LABELS: Record<CustomerAppointmentView['status'], string> = {
  confirmed: 'Confirmed',
  cancelled: 'Cancelled',
  completed: 'Completed',
  no_show: 'No-show',
};

export function AppointmentDetails({
  appointment,
  timeZone,
  showStatus = false,
}: {
  appointment: CustomerAppointmentView;
  timeZone: string;
  showStatus?: boolean;
}) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
      <dt className="text-muted-foreground">Service</dt>
      <dd>{appointment.serviceName}</dd>
      <dt className="text-muted-foreground">With</dt>
      <dd>{appointment.staffName}</dd>
      <dt className="text-muted-foreground">Day</dt>
      <dd>{formatDay(appointment.startsAt, timeZone)}</dd>
      <dt className="text-muted-foreground">Time</dt>
      <dd>
        {formatTime(appointment.startsAt, timeZone)} to{' '}
        {formatTime(appointment.endsAt, timeZone)}
      </dd>
      <dt className="text-muted-foreground">Duration</dt>
      <dd>{formatDuration(appointment.durationMinutes)}</dd>
      <dt className="text-muted-foreground">Price</dt>
      <dd>{formatPrice(appointment.priceMinor, appointment.currency)}</dd>
      {showStatus && (
        <>
          <dt className="text-muted-foreground">Status</dt>
          <dd>{STATUS_LABELS[appointment.status]}</dd>
        </>
      )}
    </dl>
  );
}
