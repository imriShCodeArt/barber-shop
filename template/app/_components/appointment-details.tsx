import { AppointmentDetails as AppointmentDetailsView } from '@clearweb/rails-ui';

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
    <AppointmentDetailsView
      service={appointment.serviceName}
      staff={appointment.staffName}
      day={formatDay(appointment.startsAt, timeZone)}
      startTime={formatTime(appointment.startsAt, timeZone)}
      endTime={formatTime(appointment.endsAt, timeZone)}
      duration={formatDuration(appointment.durationMinutes)}
      price={formatPrice(appointment.priceMinor, appointment.currency)}
      status={showStatus ? STATUS_LABELS[appointment.status] : undefined}
    />
  );
}
