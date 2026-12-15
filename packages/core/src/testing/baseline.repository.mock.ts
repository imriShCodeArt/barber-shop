import type {
  AppointmentChanges,
  IBaselineRepository,
} from '../application/repositories/baseline.repository.interface.js';
import { SlotUnavailableError } from '../entities/errors/booking.js';
import type {
  ManagedAppointment,
  ScheduleBlock,
  StaffAccess,
} from '../entities/models/baseline.js';
import type { Business } from '../entities/models/business.js';
import type { Service } from '../entities/models/service.js';
import type {
  StaffMember,
  WorkingHours,
} from '../entities/models/staff-member.js';
import {
  intervalsOverlap,
  type TimeInterval,
} from '../entities/rules/availability.js';
import type {
  MockAppointmentsRepository,
  MockBusinessRepository,
  MockCustomersRepository,
  MockServicesRepository,
  MockStaffMembersRepository,
} from './repositories.mock.js';

function setById<T extends { id: string }>(items: T[], item: T): void {
  const index = items.findIndex(({ id }) => id === item.id);
  if (index < 0) items.push(item);
  else items[index] = item;
}

export class MockBaselineRepository implements IBaselineRepository {
  readonly access = new Map<string, StaffAccess>();
  readonly customerAccounts = new Map<string, string>();
  readonly guestHashes = new Map<string, string>();
  readonly guestDrafts = new Map<string, Date>();
  readonly blocks: ScheduleBlock[];

  constructor(
    private readonly business: MockBusinessRepository,
    private readonly services: MockServicesRepository,
    private readonly staff: MockStaffMembersRepository,
    private readonly customers: MockCustomersRepository,
    private readonly bookings: MockAppointmentsRepository,
  ) {
    this.blocks = bookings.scheduleBlocks;
  }

  async getStaffAccess(accountId: string) {
    return this.access.get(accountId);
  }
  async listStaffAccess() {
    return [...this.access.values()];
  }
  async saveStaffAccess(access: StaffAccess) {
    this.access.set(access.accountId, access);
  }
  async deleteStaffAccess(accountId: string) {
    this.access.delete(accountId);
  }

  async lockCustomerAccount() {
    // The test double executes callbacks directly. Concurrent writes are tested in Postgres.
  }
  async getCustomerForAccount(accountId: string) {
    const id = this.customerAccounts.get(accountId);
    return this.customers.customers.find((customer) => customer.id === id);
  }
  async linkCustomerAccount(accountId: string, customerId: string) {
    this.customerAccounts.set(accountId, customerId);
  }
  async getAccountIdForCustomer(customerId: string) {
    for (const [accountId, id] of this.customerAccounts) {
      if (id === customerId) return accountId;
    }
    return undefined;
  }
  async moveAppointmentToCustomer(id: string, customerId: string) {
    const row = this.bookings.appointments.find((item) => item.id === id);
    if (!row) throw new Error('Missing booking fixture.');
    setById(this.bookings.appointments, { ...row, customerId });
    const updated = await this.getManagedAppointment(id);
    if (!updated) throw new Error('Missing booking fixture.');
    return updated;
  }
  async getManagedAppointment(
    id: string,
  ): Promise<ManagedAppointment | undefined> {
    const appointment = this.bookings.appointments.find(
      (item) => item.id === id,
    );
    if (!appointment) return undefined;
    const customer = this.customers.customers.find(
      (item) => item.id === appointment.customerId,
    );
    const staff = await this.staff.getStaffMember(appointment.staffMemberId);
    const service = await this.services.getService(appointment.serviceId);
    if (!customer || !staff || !service)
      throw new Error('Missing booking fixture.');
    return {
      ...appointment,
      customer,
      staffName: staff.name,
      serviceName: service.name,
    };
  }
  private async matchingAppointments(ids: string[]) {
    const rows = await Promise.all(
      ids.map((id) => this.getManagedAppointment(id)),
    );
    return rows
      .filter((row) => row !== undefined)
      .sort((a, b) => +a.startsAt - +b.startsAt);
  }
  async listCustomerAppointments(customerId: string) {
    return this.matchingAppointments(
      this.bookings.appointments
        .filter((appointment) => appointment.customerId === customerId)
        .map(({ id }) => id),
    );
  }
  async listSchedule(range: TimeInterval, staffMemberId?: string) {
    return this.matchingAppointments(
      this.bookings.appointments
        .filter(
          (appointment) =>
            (!staffMemberId || appointment.staffMemberId === staffMemberId) &&
            intervalsOverlap(appointment, range),
        )
        .map(({ id }) => id),
    );
  }
  async updateAppointment(id: string, changes: AppointmentChanges) {
    const row = this.bookings.appointments.find((item) => item.id === id);
    if (!row) throw new Error('Missing booking fixture.');
    const next = { ...row, ...changes };
    if (
      next.status !== 'cancelled' &&
      this.bookings.appointments.some(
        (other) =>
          other.id !== id &&
          other.status !== 'cancelled' &&
          other.staffMemberId === next.staffMemberId &&
          intervalsOverlap(other, next),
      )
    ) {
      throw new SlotUnavailableError('taken');
    }
    setById(this.bookings.appointments, next);
    const updated = await this.getManagedAppointment(id);
    if (!updated) throw new Error('Missing booking fixture.');
    return updated;
  }
  async getGuestTokenHash(appointmentId: string) {
    return this.guestHashes.get(appointmentId);
  }
  async issueGuestTokenHash({
    hash,
    issuedAt,
    expiresAt,
  }: {
    hash: string;
    issuedAt: Date;
    expiresAt: Date;
  }) {
    for (const [key, expiry] of this.guestDrafts) {
      if (expiry <= issuedAt) this.guestDrafts.delete(key);
    }
    this.guestDrafts.set(hash, expiresAt);
  }
  async consumeGuestTokenHash(hash: string, now: Date) {
    const expiresAt = this.guestDrafts.get(hash);
    return !!expiresAt && expiresAt > now && this.guestDrafts.delete(hash);
  }
  async saveGuestTokenHash(appointmentId: string, hash: string) {
    this.guestHashes.set(appointmentId, hash);
  }

  async hasAppointments() {
    return this.bookings.appointments.length > 0;
  }
  async listConfirmedAppointments(staffMemberId: string | null) {
    return this.bookings.appointments.filter(
      (item) =>
        item.status === 'confirmed' &&
        (staffMemberId === null || item.staffMemberId === staffMemberId),
    );
  }
  async listServices() {
    return [...this.services.services];
  }
  async listStaffMembers() {
    return [...this.staff.staffMembers];
  }
  async listAssignedServices(staffMemberId: string) {
    return this.staff.assignments
      .filter((item) => item.staffMemberId === staffMemberId)
      .map((item) => item.serviceId);
  }
  async saveBusiness(business: Business) {
    this.business.business = business;
  }
  async saveService(service: Service) {
    setById(this.services.services, service);
  }
  async saveStaffMember(staff: StaffMember, serviceIds: string[]) {
    setById(this.staff.staffMembers, staff);
    this.staff.assignments = [
      ...this.staff.assignments.filter(
        ({ staffMemberId }) => staffMemberId !== staff.id,
      ),
      ...serviceIds.map((serviceId) => ({
        staffMemberId: staff.id,
        serviceId,
      })),
    ];
  }
  async replaceWorkingHours(staffMemberId: string, hours: WorkingHours[]) {
    this.staff.workingHours = [
      ...this.staff.workingHours.filter(
        (item) => item.staffMemberId !== staffMemberId,
      ),
      ...hours,
    ];
  }
  async listScheduleBlocks() {
    return [...this.blocks];
  }
  async addScheduleBlock(block: ScheduleBlock) {
    setById(this.blocks, block);
  }
  async deleteScheduleBlock(id: string) {
    const index = this.blocks.findIndex((item) => item.id === id);
    if (index >= 0) this.blocks.splice(index, 1);
  }
}
