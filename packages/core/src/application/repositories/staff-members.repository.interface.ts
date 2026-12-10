import type {
  ServiceAssignment,
  StaffMember,
  WorkingHours,
} from '../../entities/models/staff-member.js';
import type { ITransaction } from '../../entities/models/transaction.interface.js';

export interface IStaffMembersRepository {
  getStaffMember(
    id: string,
    tx?: ITransaction,
  ): Promise<StaffMember | undefined>;
  /** Staff members who are active and bookable, ordered by name. */
  listBookableStaffMembers(tx?: ITransaction): Promise<StaffMember[]>;
  listServiceAssignments(tx?: ITransaction): Promise<ServiceAssignment[]>;
  performsService(
    staffMemberId: string,
    serviceId: string,
    tx?: ITransaction,
  ): Promise<boolean>;
  listWorkingHours(
    staffMemberId: string,
    tx?: ITransaction,
  ): Promise<WorkingHours[]>;
}
