import type {
  IStaffMembersRepository,
  ITransaction,
  ServiceAssignment,
  StaffMember,
  WorkingHours,
} from '@barber-shop/core';
import { and, asc, eq } from 'drizzle-orm';

import { executor, type BookingDatabase } from '../database.js';
import { serviceAssignments, staffMembers, workingHours } from '../schema.js';

export class StaffMembersRepository implements IStaffMembersRepository {
  constructor(private readonly db: BookingDatabase) {}

  async getStaffMember(
    id: string,
    tx?: ITransaction,
  ): Promise<StaffMember | undefined> {
    const [row] = await executor(this.db, tx)
      .select()
      .from(staffMembers)
      .where(eq(staffMembers.id, id));
    return row;
  }

  listBookableStaffMembers(tx?: ITransaction): Promise<StaffMember[]> {
    return executor(this.db, tx)
      .select()
      .from(staffMembers)
      .where(
        and(eq(staffMembers.active, true), eq(staffMembers.bookable, true)),
      )
      .orderBy(asc(staffMembers.name));
  }

  listServiceAssignments(tx?: ITransaction): Promise<ServiceAssignment[]> {
    return executor(this.db, tx).select().from(serviceAssignments);
  }

  async performsService(
    staffMemberId: string,
    serviceId: string,
    tx?: ITransaction,
  ): Promise<boolean> {
    const rows = await executor(this.db, tx)
      .select({ serviceId: serviceAssignments.serviceId })
      .from(serviceAssignments)
      .where(
        and(
          eq(serviceAssignments.staffMemberId, staffMemberId),
          eq(serviceAssignments.serviceId, serviceId),
        ),
      );
    return rows.length > 0;
  }

  listWorkingHours(
    staffMemberId: string,
    tx?: ITransaction,
  ): Promise<WorkingHours[]> {
    return executor(this.db, tx)
      .select({
        staffMemberId: workingHours.staffMemberId,
        weekday: workingHours.weekday,
        startMinute: workingHours.startMinute,
        endMinute: workingHours.endMinute,
      })
      .from(workingHours)
      .where(eq(workingHours.staffMemberId, staffMemberId))
      .orderBy(asc(workingHours.weekday), asc(workingHours.startMinute));
  }
}
