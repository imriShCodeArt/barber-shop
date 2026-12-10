import { BusinessNotSetUpError } from '../../../entities/errors/common.js';
import type { Business } from '../../../entities/models/business.js';
import type { Service } from '../../../entities/models/service.js';
import type { IBusinessRepository } from '../../repositories/business.repository.interface.js';
import type { IServicesRepository } from '../../repositories/services.repository.interface.js';
import type { IStaffMembersRepository } from '../../repositories/staff-members.repository.interface.js';

export type BookingOptions = {
  business: Business;
  /** Offered services that at least one bookable staff member performs. */
  services: Array<Service & { staffMembers: { id: string; name: string }[] }>;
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
  ) =>
  async (): Promise<BookingOptions> => {
    const business = await businessRepository.getBusiness();
    if (!business) {
      throw new BusinessNotSetUpError();
    }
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
    };
  };
