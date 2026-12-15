import type { Appointment } from '../../entities/models/appointment.js';
import type {
  ManagedAppointment,
  ScheduleBlock,
  StaffAccess,
} from '../../entities/models/baseline.js';
import type { Business } from '../../entities/models/business.js';
import type { Customer } from '../../entities/models/customer.js';
import type { Service } from '../../entities/models/service.js';
import type {
  StaffMember,
  WorkingHours,
} from '../../entities/models/staff-member.js';
import type { ITransaction } from '../../entities/models/transaction.interface.js';
import type { TimeInterval } from '../../entities/rules/availability.js';

export type AppointmentChanges = Partial<
  Pick<Appointment, 'staffMemberId' | 'startsAt' | 'endsAt' | 'status'>
>;

/** Storage for access, appointment management, and business configuration. */
export interface IBaselineRepository {
  getStaffAccess(
    accountId: string,
    tx?: ITransaction,
  ): Promise<StaffAccess | undefined>;
  listStaffAccess(tx?: ITransaction): Promise<StaffAccess[]>;
  saveStaffAccess(access: StaffAccess, tx: ITransaction): Promise<void>;
  deleteStaffAccess(accountId: string, tx: ITransaction): Promise<void>;

  /** Serialize creation of the customer profile for one account. */
  lockCustomerAccount(accountId: string, tx: ITransaction): Promise<void>;
  getCustomerForAccount(
    accountId: string,
    tx?: ITransaction,
  ): Promise<Customer | undefined>;
  linkCustomerAccount(
    accountId: string,
    customerId: string,
    tx: ITransaction,
  ): Promise<void>;
  /** The account linked to this customer, when one exists. */
  getAccountIdForCustomer(
    customerId: string,
    tx?: ITransaction,
  ): Promise<string | undefined>;
  /**
   * Moves one appointment onto another customer.
   * Service, staff, time, price, duration and status stay as stored.
   */
  moveAppointmentToCustomer(
    id: string,
    customerId: string,
    tx: ITransaction,
  ): Promise<ManagedAppointment>;

  getManagedAppointment(
    id: string,
    tx?: ITransaction,
    forUpdate?: boolean,
  ): Promise<ManagedAppointment | undefined>;
  listCustomerAppointments(
    customerId: string,
    tx?: ITransaction,
  ): Promise<ManagedAppointment[]>;
  listSchedule(
    range: TimeInterval,
    staffMemberId?: string,
    tx?: ITransaction,
  ): Promise<ManagedAppointment[]>;
  updateAppointment(
    id: string,
    changes: AppointmentChanges,
    tx: ITransaction,
  ): Promise<ManagedAppointment>;
  getGuestTokenHash(
    appointmentId: string,
    tx?: ITransaction,
  ): Promise<string | undefined>;
  issueGuestTokenHash(
    draft: { hash: string; issuedAt: Date; expiresAt: Date },
    tx: ITransaction,
  ): Promise<void>;
  consumeGuestTokenHash(
    hash: string,
    now: Date,
    tx: ITransaction,
  ): Promise<boolean>;
  saveGuestTokenHash(
    appointmentId: string,
    hash: string,
    tx: ITransaction,
  ): Promise<void>;

  hasAppointments(tx: ITransaction): Promise<boolean>;
  listConfirmedAppointments(
    staffMemberId: string | null,
    tx: ITransaction,
  ): Promise<Appointment[]>;
  listServices(tx?: ITransaction): Promise<Service[]>;
  listStaffMembers(tx?: ITransaction): Promise<StaffMember[]>;
  listAssignedServices(
    staffMemberId: string,
    tx?: ITransaction,
  ): Promise<string[]>;
  saveBusiness(business: Business, tx: ITransaction): Promise<void>;
  saveService(service: Service, tx: ITransaction): Promise<void>;
  saveStaffMember(
    staffMember: StaffMember,
    serviceIds: string[],
    tx: ITransaction,
  ): Promise<void>;
  replaceWorkingHours(
    staffMemberId: string,
    hours: WorkingHours[],
    tx: ITransaction,
  ): Promise<void>;
  listScheduleBlocks(tx?: ITransaction): Promise<ScheduleBlock[]>;
  addScheduleBlock(block: ScheduleBlock, tx: ITransaction): Promise<void>;
  deleteScheduleBlock(id: string, tx: ITransaction): Promise<void>;
}
