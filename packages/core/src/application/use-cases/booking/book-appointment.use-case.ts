import { z } from 'zod';

import {
  DuplicateRequestError,
  SlotUnavailableError,
} from '../../../entities/errors/booking.js';
import { InputParseError } from '../../../entities/errors/common.js';
import type { Appointment } from '../../../entities/models/appointment.js';
import { customerContactSchema } from '../../../entities/models/customer.js';
import { findStartProblem } from '../../../entities/rules/availability.js';
import type { IAppointmentsRepository } from '../../repositories/appointments.repository.interface.js';
import type { IBusinessRepository } from '../../repositories/business.repository.interface.js';
import type { ICustomersRepository } from '../../repositories/customers.repository.interface.js';
import type { IServicesRepository } from '../../repositories/services.repository.interface.js';
import type { IStaffMembersRepository } from '../../repositories/staff-members.repository.interface.js';
import type { IClockService } from '../../services/clock.service.interface.js';
import type { ITransactionManagerService } from '../../services/transaction-manager.service.interface.js';
import { loadBookablePair } from './bookable-pair.js';

const inputSchema = z.object({
  serviceId: z.uuid(),
  staffMemberId: z.uuid(),
  startsAt: z.date(),
  customer: customerContactSchema,
  /**
   * A UUID the caller creates once per booking attempt. Sending the same
   * request again returns the first appointment instead of making another.
   */
  requestKey: z.uuid(),
});

export type BookAppointmentInput = z.input<typeof inputSchema>;

export type IBookAppointmentUseCase = ReturnType<typeof bookAppointmentUseCase>;

/**
 * Books one service with one staff member for a customer without an account.
 *
 * Throws InputParseError, NotBookableError or SlotUnavailableError. Nothing is
 * saved when it throws.
 */
export const bookAppointmentUseCase =
  (
    businessRepository: IBusinessRepository,
    servicesRepository: IServicesRepository,
    staffMembersRepository: IStaffMembersRepository,
    customersRepository: ICustomersRepository,
    appointmentsRepository: IAppointmentsRepository,
    transactionManagerService: ITransactionManagerService,
    clockService: IClockService,
  ) =>
  async (input: BookAppointmentInput): Promise<Appointment> => {
    const parsed = inputSchema.safeParse(input);
    if (!parsed.success) {
      throw new InputParseError('Invalid booking request', {
        cause: parsed.error,
      });
    }
    const { serviceId, staffMemberId, startsAt, customer, requestKey } =
      parsed.data;

    const earlier =
      await appointmentsRepository.findAppointmentByRequestKey(requestKey);
    if (earlier) {
      return earlier;
    }

    try {
      return await transactionManagerService.startTransaction(async (tx) => {
        const { business, service, hours } = await loadBookablePair(
          { businessRepository, servicesRepository, staffMembersRepository },
          serviceId,
          staffMemberId,
          tx,
        );
        const endsAt = new Date(
          startsAt.getTime() + service.durationMinutes * 60_000,
        );
        const now = clockService.now();
        const problem = findStartProblem({
          startsAt,
          durationMinutes: service.durationMinutes,
          timeZone: business.timeZone,
          slotIntervalMinutes: business.slotIntervalMinutes,
          bookingWindowDays: business.bookingWindowDays,
          hours,
          busy: await appointmentsRepository.listBusyIntervals(
            staffMemberId,
            { startsAt, endsAt },
            tx,
          ),
          now,
        });
        if (problem) {
          throw new SlotUnavailableError(problem);
        }

        const saved = await customersRepository.createCustomer(
          {
            id: crypto.randomUUID(),
            name: customer.name,
            email: customer.email ?? null,
            phone: customer.phone ?? null,
          },
          tx,
        );
        return appointmentsRepository.createAppointment(
          {
            id: crypto.randomUUID(),
            customerId: saved.id,
            serviceId,
            staffMemberId,
            startsAt,
            endsAt,
            priceMinor: service.priceMinor,
            currency: business.currency,
            durationMinutes: service.durationMinutes,
            status: 'confirmed',
            requestKey,
            createdAt: now,
          },
          tx,
        );
      });
    } catch (error) {
      // The same request may have arrived twice at once, with the other copy winning.
      if (
        error instanceof DuplicateRequestError ||
        error instanceof SlotUnavailableError
      ) {
        const first =
          await appointmentsRepository.findAppointmentByRequestKey(requestKey);
        if (first) {
          return first;
        }
      }
      throw error;
    }
  };
