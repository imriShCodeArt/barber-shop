import { AppointmentDetails as AppointmentDetailsView } from '@clearweb/rails-ui';

import { getMessages, type Messages } from '@/app/_lib/i18n';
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
}: {
  appointment: CustomerAppointmentView;
  timeZone: string;
  showStatus?: boolean;
  locale?: Locale;
}) {
  const messages = getMessages(locale);
  const statusKey =
    appointment.status === 'no_show' ? 'no-show' : appointment.status;
  return (
    <AppointmentDetailsView
      service={appointment.serviceName}
      staff={appointment.staffName}
      day={formatDay(appointment.startsAt, timeZone, locale)}
      startTime={formatTime(appointment.startsAt, timeZone, locale)}
      endTime={formatTime(appointment.endsAt, timeZone, locale)}
      duration={formatDuration(
        appointment.durationMinutes,
        messages.format.duration,
      )}
      price={formatPrice(appointment.priceMinor, appointment.currency, locale)}
      messages={messages.appointmentDetails}
      status={
        showStatus
          ? (messages.appointmentStatus[
              statusKey as keyof Messages['appointmentStatus']
            ] ?? statusKey)
          : undefined
      }
    />
  );
}
