import { NotBookableError } from '../../../entities/errors/booking.js';
import { BusinessNotSetUpError } from '../../../entities/errors/common.js';
import type { Business } from '../../../entities/models/business.js';
import type { Service } from '../../../entities/models/service.js';
import type {
  StaffMember,
  WorkingHours,
} from '../../../entities/models/staff-member.js';
import type { ITransaction } from '../../../entities/models/transaction.interface.js';
import type { IBusinessRepository } from '../../repositories/business.repository.interface.js';
import type { IServicesRepository } from '../../repositories/services.repository.interface.js';
import type { IStaffMembersRepository } from '../../repositories/staff-members.repository.interface.js';

export type BookablePair = {
  business: Business;
  service: Service;
  staffMember: StaffMember;
  hours: WorkingHours[];
};

/**
 * Loads what a booking of this service with this staff member depends on.
 * Throws NotBookableError unless the service is offered and the staff member
 * is active, bookable and assigned to it.
 */
export async function loadBookablePair(
  repositories: {
    businessRepository: IBusinessRepository;
    servicesRepository: IServicesRepository;
    staffMembersRepository: IStaffMembersRepository;
  },
  serviceId: string,
  staffMemberId: string,
  tx?: ITransaction,
): Promise<BookablePair> {
  const { businessRepository, servicesRepository, staffMembersRepository } =
    repositories;
  const business = await businessRepository.getBusiness(tx);
  if (!business) {
    throw new BusinessNotSetUpError();
  }
  // One at a time: a transaction runs on a single database connection.
  const service = await servicesRepository.getService(serviceId, tx);
  const staffMember = await staffMembersRepository.getStaffMember(
    staffMemberId,
    tx,
  );
  const performs = await staffMembersRepository.performsService(
    staffMemberId,
    serviceId,
    tx,
  );
  if (
    !service?.offered ||
    !staffMember?.active ||
    !staffMember.bookable ||
    !performs
  ) {
    throw new NotBookableError();
  }
  const hours = await staffMembersRepository.listWorkingHours(
    staffMemberId,
    tx,
  );
  return { business, service, staffMember, hours };
}
