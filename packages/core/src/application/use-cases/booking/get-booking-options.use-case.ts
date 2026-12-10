import { BusinessNotSetUpError } from '../../../entities/errors/common.js';
import type { Business } from '../../../entities/models/business.js';
import type { Service } from '../../../entities/models/service.js';
import {
  addDays,
  formatLocalDate,
  localDateDiffDays,
  zonedParts,
} from '../../../entities/rules/time.js';
import type { IClockService } from '../../services/clock.service.interface.js';
import type { IBusinessRepository } from '../../repositories/business.repository.interface.js';
import type { IServicesRepository } from '../../repositories/services.repository.interface.js';
import type { IStaffMembersRepository } from '../../repositories/staff-members.repository.interface.js';

export type BookingOptions = {
  business: Business;
  /** Offered services that at least one bookable staff member performs. */
  services: Array<Service & { staffMembers: { id: string; name: string }[] }>;
  /**
   * The first and last calendar date a customer can book now, as YYYY-MM-DD in
   * the business's time zone: today, and the last day of the booking window.
   */
  firstDate: string;
  lastDate: string;
};

export type IGetBookingOptionsUseCase = ReturnType<
  typeof getBookingOptionsUseCase
>;

/** What a customer can choose from when starting a booking. */
export const getBookingOptionsUseCase =
  (
    businessRepository: IBusinessRepository,
    servicesRepository: IServicesRepository,
    staffMembersRepository: IStaffMembersRepository,
    clockService: IClockService,
  ) =>
  async (): Promise<BookingOptions> => {
    const business = await businessRepository.getBusiness();
    if (!business) {
      throw new BusinessNotSetUpError();
    }
    const today = zonedParts(clockService.now(), business.timeZone);
    // Booking forms and availability input both use four-digit ISO dates.
    const supportedDaysAhead = localDateDiffDays(today, {
      year: 9999,
      month: 12,
      day: 31,
    });
    const [services, staffMembers, assignments] = await Promise.all([
      servicesRepository.listOfferedServices(),
      staffMembersRepository.listBookableStaffMembers(),
      staffMembersRepository.listServiceAssignments(),
    ]);
    return {
      business,
      services: services
        .map((service) => ({
          ...service,
          staffMembers: staffMembers
            .filter((staffMember) =>
              assignments.some(
                (assignment) =>
                  assignment.serviceId === service.id &&
                  assignment.staffMemberId === staffMember.id,
              ),
            )
            .map(({ id, name }) => ({ id, name })),
        }))
        .filter((service) => service.staffMembers.length > 0),
      firstDate: formatLocalDate(today),
      lastDate: formatLocalDate(
        addDays(
          today,
          Math.min(business.bookingWindowDays, supportedDaysAhead),
        ),
      ),
    };
  };
