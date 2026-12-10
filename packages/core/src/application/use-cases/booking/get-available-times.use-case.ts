import { z } from 'zod';

import { InputParseError } from '../../../entities/errors/common.js';
import { listFreeStarts } from '../../../entities/rules/availability.js';
import { parseLocalDate } from '../../../entities/rules/time.js';
import type { IAppointmentsRepository } from '../../repositories/appointments.repository.interface.js';
import type { IBusinessRepository } from '../../repositories/business.repository.interface.js';
import type { IServicesRepository } from '../../repositories/services.repository.interface.js';
import type { IStaffMembersRepository } from '../../repositories/staff-members.repository.interface.js';
import type { IClockService } from '../../services/clock.service.interface.js';
import { loadBookablePair } from './bookable-pair.js';

const inputSchema = z.object({
  serviceId: z.uuid(),
  staffMemberId: z.uuid(),
  /** A calendar date in the business's time zone, as YYYY-MM-DD. */
  date: z.iso.date(),
});

export type GetAvailableTimesInput = z.infer<typeof inputSchema>;

export type IGetAvailableTimesUseCase = ReturnType<
  typeof getAvailableTimesUseCase
>;

/**
 * The start times a customer can book on one date. Showing them reserves
 * nothing: every check runs again when the customer books.
 */
export const getAvailableTimesUseCase =
  (
    businessRepository: IBusinessRepository,
    servicesRepository: IServicesRepository,
    staffMembersRepository: IStaffMembersRepository,
    appointmentsRepository: IAppointmentsRepository,
    clockService: IClockService,
  ) =>
  async (input: GetAvailableTimesInput): Promise<Date[]> => {
    const parsed = inputSchema.safeParse(input);
    if (!parsed.success) {
      throw new InputParseError('Invalid availability request', {
        cause: parsed.error,
      });
    }
    const { serviceId, staffMemberId, date } = parsed.data;
    const { business, service, hours } = await loadBookablePair(
      { businessRepository, servicesRepository, staffMembersRepository },
      serviceId,
      staffMemberId,
    );
    // A local day lies within a day of the same calendar date in UTC.
    const { year, month, day } = parseLocalDate(date);
    const busy = await appointmentsRepository.listBusyIntervals(staffMemberId, {
      startsAt: new Date(Date.UTC(year, month - 1, day - 1)),
      endsAt: new Date(Date.UTC(year, month - 1, day + 2)),
    });
    return listFreeStarts({
      localDate: date,
      durationMinutes: service.durationMinutes,
      timeZone: business.timeZone,
      slotIntervalMinutes: business.slotIntervalMinutes,
      bookingWindowDays: business.bookingWindowDays,
      hours,
      busy,
      now: clockService.now(),
    });
  };
