import type { Appointment, IBookAppointmentUseCase } from '@barber-shop/core';
import { z } from 'zod';

import type { IInstrumentationService } from '@/src/application/services/instrumentation.service.interface';
import { InputParseError } from '@/src/entities/errors/common';

/** A form sends an empty string for a field the customer left blank. */
const optionalText = z
  .string()
  .trim()
  .transform((value) => (value === '' ? undefined : value))
  .optional();

const inputSchema = z.object({
  serviceId: z.string(),
  staffMemberId: z.string(),
  startsAt: z.iso.datetime(),
  name: z.string(),
  email: optionalText,
  phone: optionalText,
  requestKey: z.string(),
});

function presenter(appointment: Appointment) {
  return {
    id: appointment.id,
    startsAt: appointment.startsAt.toISOString(),
    endsAt: appointment.endsAt.toISOString(),
    priceMinor: appointment.priceMinor,
    currency: appointment.currency,
    durationMinutes: appointment.durationMinutes,
  };
}

export type BookedAppointmentView = ReturnType<typeof presenter>;

export type IBookAppointmentController = ReturnType<
  typeof bookAppointmentController
>;

/**
 * Books an appointment for a guest customer.
 * Throws InputParseError, NotBookableError or SlotUnavailableError.
 */
export const bookAppointmentController =
  (
    instrumentationService: IInstrumentationService,
    bookAppointmentUseCase: IBookAppointmentUseCase,
  ) =>
  async (input: {
    serviceId?: unknown;
    staffMemberId?: unknown;
    startsAt?: unknown;
    name?: unknown;
    email?: unknown;
    phone?: unknown;
    requestKey?: unknown;
  }): Promise<BookedAppointmentView> =>
    instrumentationService.startSpan(
      { name: 'bookAppointment Controller' },
      async () => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          throw new InputParseError('Invalid booking request', {
            cause: parsed.error,
          });
        }
        const {
          serviceId,
          staffMemberId,
          startsAt,
          name,
          email,
          phone,
          requestKey,
        } = parsed.data;
        // The use case checks the ids and the customer's details itself.
        const appointment = await bookAppointmentUseCase({
          serviceId,
          staffMemberId,
          startsAt: new Date(startsAt),
          customer: { name, email, phone },
          requestKey,
        });
        return presenter(appointment);
      },
    );
