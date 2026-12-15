import {
  SlotUnavailableError,
  type Appointment,
  type AppointmentChanges,
  type Business,
  type Customer,
  type IBaselineRepository,
  type ITransaction,
  type ManagedAppointment,
  type ScheduleBlock,
  type Service,
  type StaffAccess,
  type StaffMember,
  type TimeInterval,
  type WorkingHours,
} from '@clearweb/rails';
import { and, asc, eq, gt, lt, lte } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';

import {
  brokeConstraint,
  executor,
  type BookingDatabase,
} from '../database.js';
import { lockCustomerAccount } from '../locks.js';
import {
  appointments,
  business,
  customerAccountLinks,
  customers,
  guestTokenDrafts,
  guestTokenHashes,
  scheduleBlocks,
  serviceAssignments,
  services,
  staffAccess,
  staffMembers,
  workingHours,
} from '../schema.js';
import { toAppointment } from './appointments.repository.js';

const customerFields = {
  id: customers.id,
  name: customers.name,
  email: customers.email,
  phone: customers.phone,
};

// PostgreSQL requires an unqualified relation name in FOR UPDATE OF.
const managed = alias(appointments, 'managed');

function managedAppointments(db: BookingDatabase) {
  return db
    .select({
      appointment: managed,
      customer: customerFields,
      staffName: staffMembers.name,
      serviceName: services.name,
    })
    .from(managed)
    .innerJoin(customers, eq(managed.customerId, customers.id))
    .innerJoin(staffMembers, eq(managed.staffMemberId, staffMembers.id))
    .innerJoin(services, eq(managed.serviceId, services.id));
}

function toManagedAppointment(row: {
  appointment: typeof appointments.$inferSelect;
  customer: Customer;
  staffName: string;
  serviceName: string;
}): ManagedAppointment {
  const { appointment, ...details } = row;
  return { ...toAppointment(appointment), ...details };
}

export class BaselineRepository implements IBaselineRepository {
  constructor(private readonly db: BookingDatabase) {}

  async getStaffAccess(accountId: string, tx?: ITransaction) {
    const [access] = await executor(this.db, tx)
      .select()
      .from(staffAccess)
      .where(eq(staffAccess.accountId, accountId));
    return access;
  }

  listStaffAccess(tx?: ITransaction): Promise<StaffAccess[]> {
    return executor(this.db, tx)
      .select()
      .from(staffAccess)
      .orderBy(asc(staffAccess.accountId));
  }

  async saveStaffAccess(access: StaffAccess, tx: ITransaction): Promise<void> {
    const { accountId, ...details } = access;
    await executor(this.db, tx)
      .insert(staffAccess)
      .values(access)
      .onConflictDoUpdate({ target: staffAccess.accountId, set: details });
  }

  async deleteStaffAccess(accountId: string, tx: ITransaction): Promise<void> {
    await executor(this.db, tx)
      .delete(staffAccess)
      .where(eq(staffAccess.accountId, accountId));
  }

  lockCustomerAccount(accountId: string, tx: ITransaction): Promise<void> {
    return lockCustomerAccount(executor(this.db, tx), accountId);
  }

  async getCustomerForAccount(accountId: string, tx?: ITransaction) {
    const [customer] = await executor(this.db, tx)
      .select(customerFields)
      .from(customerAccountLinks)
      .innerJoin(customers, eq(customerAccountLinks.customerId, customers.id))
      .where(eq(customerAccountLinks.accountId, accountId));
    return customer;
  }

  async linkCustomerAccount(
    accountId: string,
    customerId: string,
    tx: ITransaction,
  ): Promise<void> {
    await executor(this.db, tx)
      .insert(customerAccountLinks)
      .values({ accountId, customerId });
  }

  async getAccountIdForCustomer(
    customerId: string,
    tx?: ITransaction,
  ): Promise<string | undefined> {
    const [row] = await executor(this.db, tx)
      .select({ accountId: customerAccountLinks.accountId })
      .from(customerAccountLinks)
      .where(eq(customerAccountLinks.customerId, customerId));
    return row?.accountId;
  }

  async moveAppointmentToCustomer(
    id: string,
    customerId: string,
    tx: ITransaction,
  ): Promise<ManagedAppointment> {
    await executor(this.db, tx)
      .update(appointments)
      .set({ customerId })
      .where(eq(appointments.id, id));
    const appointment = await this.getManagedAppointment(id, tx);
    if (!appointment) {
      throw new Error('No appointment exists with the given ID.');
    }
    return appointment;
  }

  async getManagedAppointment(
    id: string,
    tx?: ITransaction,
    forUpdate = false,
  ): Promise<ManagedAppointment | undefined> {
    if (forUpdate && !tx) {
      throw new Error('An appointment lock requires a transaction.');
    }
    const query = managedAppointments(executor(this.db, tx)).where(
      eq(managed.id, id),
    );
    const [row] = await (forUpdate
      ? query.for('update', { of: managed })
      : query);
    return row && toManagedAppointment(row);
  }

  async listCustomerAppointments(
    customerId: string,
    tx?: ITransaction,
  ): Promise<ManagedAppointment[]> {
    const rows = await managedAppointments(executor(this.db, tx))
      .where(eq(managed.customerId, customerId))
      .orderBy(asc(managed.startsAt), asc(managed.id));
    return rows.map(toManagedAppointment);
  }

  async listSchedule(
    range: TimeInterval,
    staffMemberId?: string,
    tx?: ITransaction,
  ): Promise<ManagedAppointment[]> {
    const rows = await managedAppointments(executor(this.db, tx))
      .where(
        and(
          lt(managed.startsAt, range.endsAt),
          gt(managed.endsAt, range.startsAt),
          staffMemberId === undefined
            ? undefined
            : eq(managed.staffMemberId, staffMemberId),
        ),
      )
      .orderBy(asc(managed.startsAt), asc(managed.id));
    return rows.map(toManagedAppointment);
  }

  async updateAppointment(
    id: string,
    changes: AppointmentChanges,
    tx: ITransaction,
  ): Promise<ManagedAppointment> {
    const { staffMemberId, startsAt, endsAt, status } = changes;
    if (
      staffMemberId !== undefined ||
      startsAt !== undefined ||
      endsAt !== undefined ||
      status !== undefined
    ) {
      try {
        await executor(this.db, tx)
          .update(appointments)
          .set({ staffMemberId, startsAt, endsAt, status })
          .where(eq(appointments.id, id));
      } catch (error) {
        if (brokeConstraint(error, 'appointments_no_overlap')) {
          throw new SlotUnavailableError('taken', { cause: error });
        }
        throw error;
      }
    }
    const appointment = await this.getManagedAppointment(id, tx);
    if (!appointment) {
      throw new Error('No appointment exists with the given ID.');
    }
    return appointment;
  }

  async getGuestTokenHash(
    appointmentId: string,
    tx?: ITransaction,
  ): Promise<string | undefined> {
    const [row] = await executor(this.db, tx)
      .select({ hash: guestTokenHashes.hash })
      .from(guestTokenHashes)
      .where(eq(guestTokenHashes.appointmentId, appointmentId));
    return row?.hash;
  }

  async issueGuestTokenHash(
    {
      hash,
      issuedAt,
      expiresAt,
    }: { hash: string; issuedAt: Date; expiresAt: Date },
    tx: ITransaction,
  ): Promise<void> {
    const query = executor(this.db, tx);
    await query
      .delete(guestTokenDrafts)
      .where(lte(guestTokenDrafts.expiresAt, issuedAt));
    await query.insert(guestTokenDrafts).values({ hash, expiresAt });
  }

  async consumeGuestTokenHash(
    hash: string,
    now: Date,
    tx: ITransaction,
  ): Promise<boolean> {
    const [claimed] = await executor(this.db, tx)
      .delete(guestTokenDrafts)
      .where(
        and(
          eq(guestTokenDrafts.hash, hash),
          gt(guestTokenDrafts.expiresAt, now),
        ),
      )
      .returning({ hash: guestTokenDrafts.hash });
    return claimed !== undefined;
  }

  async saveGuestTokenHash(
    appointmentId: string,
    hash: string,
    tx: ITransaction,
  ): Promise<void> {
    await executor(this.db, tx)
      .insert(guestTokenHashes)
      .values({ appointmentId, hash })
      .onConflictDoUpdate({
        target: guestTokenHashes.appointmentId,
        set: { hash },
      });
  }

  async hasAppointments(tx: ITransaction): Promise<boolean> {
    const [row] = await executor(this.db, tx)
      .select({ id: appointments.id })
      .from(appointments)
      .limit(1);
    return row !== undefined;
  }

  async listConfirmedAppointments(
    staffMemberId: string | null,
    tx: ITransaction,
  ): Promise<Appointment[]> {
    const rows = await executor(this.db, tx)
      .select()
      .from(appointments)
      .where(
        and(
          eq(appointments.status, 'confirmed'),
          staffMemberId === null
            ? undefined
            : eq(appointments.staffMemberId, staffMemberId),
        ),
      )
      .orderBy(asc(appointments.startsAt), asc(appointments.id));
    return rows.map(toAppointment);
  }

  listServices(tx?: ITransaction): Promise<Service[]> {
    return executor(this.db, tx)
      .select()
      .from(services)
      .orderBy(asc(services.name), asc(services.id));
  }

  listStaffMembers(tx?: ITransaction): Promise<StaffMember[]> {
    return executor(this.db, tx)
      .select()
      .from(staffMembers)
      .orderBy(asc(staffMembers.name), asc(staffMembers.id));
  }

  async listAssignedServices(
    staffMemberId: string,
    tx?: ITransaction,
  ): Promise<string[]> {
    const rows = await executor(this.db, tx)
      .select({ serviceId: serviceAssignments.serviceId })
      .from(serviceAssignments)
      .where(eq(serviceAssignments.staffMemberId, staffMemberId))
      .orderBy(asc(serviceAssignments.serviceId));
    return rows.map(({ serviceId }) => serviceId);
  }

  async saveBusiness(record: Business, tx: ITransaction): Promise<void> {
    await executor(this.db, tx)
      .insert(business)
      .values({ ...record, id: true })
      .onConflictDoUpdate({ target: business.id, set: record });
  }

  async saveService(service: Service, tx: ITransaction): Promise<void> {
    const { id, ...details } = service;
    await executor(this.db, tx)
      .insert(services)
      .values(service)
      .onConflictDoUpdate({ target: services.id, set: details });
  }

  async saveStaffMember(
    staffMember: StaffMember,
    serviceIds: string[],
    tx: ITransaction,
  ): Promise<void> {
    const query = executor(this.db, tx);
    const { id, ...details } = staffMember;
    await query
      .insert(staffMembers)
      .values(staffMember)
      .onConflictDoUpdate({ target: staffMembers.id, set: details });
    await query
      .delete(serviceAssignments)
      .where(eq(serviceAssignments.staffMemberId, id));
    if (serviceIds.length > 0) {
      await query
        .insert(serviceAssignments)
        .values(
          serviceIds.map((serviceId) => ({ staffMemberId: id, serviceId })),
        );
    }
  }

  async replaceWorkingHours(
    staffMemberId: string,
    hours: WorkingHours[],
    tx: ITransaction,
  ): Promise<void> {
    const query = executor(this.db, tx);
    await query
      .delete(workingHours)
      .where(eq(workingHours.staffMemberId, staffMemberId));
    if (hours.length > 0) {
      await query
        .insert(workingHours)
        .values(hours.map((entry) => ({ ...entry, staffMemberId })));
    }
  }

  listScheduleBlocks(tx?: ITransaction): Promise<ScheduleBlock[]> {
    return executor(this.db, tx)
      .select()
      .from(scheduleBlocks)
      .orderBy(asc(scheduleBlocks.startsAt), asc(scheduleBlocks.id));
  }

  async addScheduleBlock(
    block: ScheduleBlock,
    tx: ITransaction,
  ): Promise<void> {
    await executor(this.db, tx).insert(scheduleBlocks).values(block);
  }

  async deleteScheduleBlock(id: string, tx: ITransaction): Promise<void> {
    await executor(this.db, tx)
      .delete(scheduleBlocks)
      .where(eq(scheduleBlocks.id, id));
  }
}
