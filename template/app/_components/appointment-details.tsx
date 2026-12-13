import { AppointmentDetails as AppointmentDetailsView } from '@clearweb/rails-ui';

import type { Messages } from '@/app/_lib/i18n';
import { he } from '@/app/_lib/i18n/he';
import {
  formatDay,
  formatDuration,
  formatPrice,
  formatTime,
} from '@/app/format';
import type { Locale } from '@/config';
import type { CustomerAppointmentView } from '@/src/interface-adapters/controllers/booking/customer-appointments.controller';

export function AppointmentDetails({
  appointment,
  timeZone,
  showStatus = false,
  locale = 'he',
  statusLabels = he.appointmentStatus,
}: {
  appointment: CustomerAppointmentView;
  timeZone: string;
  showStatus?: boolean;
  locale?: Locale;
  statusLabels?: Messages['appointmentStatus'];
}) {
  const statusKey =
    appointment.status === 'no_show' ? 'no-show' : appointment.status;
  return (
    <AppointmentDetailsView
      service={appointment.serviceName}
      staff={appointment.staffName}
      day={formatDay(appointment.startsAt, timeZone, locale)}
      startTime={formatTime(appointment.startsAt, timeZone, locale)}
      endTime={formatTime(appointment.endsAt, timeZone, locale)}
      duration={formatDuration(appointment.durationMinutes)}
      price={formatPrice(appointment.priceMinor, appointment.currency, locale)}
      status={
        showStatus
          ? (statusLabels[statusKey as keyof Messages['appointmentStatus']] ??
            statusKey)
          : undefined
      }
    />
  );
}
