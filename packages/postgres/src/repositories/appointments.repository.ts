import {
  DuplicateRequestError,
  SlotUnavailableError,
  type Appointment,
  type AppointmentStatus,
  type IAppointmentsRepository,
  type ITransaction,
  type TimeInterval,
} from '@barber-shop/core';
import { and, asc, eq, gt, isNull, lt, ne, or } from 'drizzle-orm';

import {
  brokeConstraint,
  executor,
  type BookingDatabase,
} from '../database.js';
import { appointments, scheduleBlocks } from '../schema.js';

type Row = typeof appointments.$inferSelect;

export const toAppointment = (row: Row): Appointment => ({
  ...row,
  status: row.status as AppointmentStatus,
});

export class AppointmentsRepository implements IAppointmentsRepository {
  constructor(private readonly db: BookingDatabase) {}

  async createAppointment(
    appointment: Appointment,
    tx?: ITransaction,
  ): Promise<Appointment> {
    try {
      await executor(this.db, tx).insert(appointments).values(appointment);
    } catch (error) {
      // The database decides when two requests for one slot arrive together.
      if (brokeConstraint(error, 'appointments_no_overlap')) {
        throw new SlotUnavailableError('taken', { cause: error });
      }
      if (brokeConstraint(error, 'appointments_request_key_unique')) {
        throw new DuplicateRequestError(undefined, { cause: error });
      }
      throw error;
    }
    return appointment;
  }

  async findAppointmentByRequestKey(
    requestKey: string,
    tx?: ITransaction,
  ): Promise<Appointment | undefined> {
    const [row] = await executor(this.db, tx)
      .select()
      .from(appointments)
      .where(eq(appointments.requestKey, requestKey));
    return row && toAppointment(row);
  }

  listBusyIntervals(
    staffMemberId: string,
    period: TimeInterval,
    tx?: ITransaction,
    excludeAppointmentId?: string,
  ): Promise<TimeInterval[]> {
    const query = executor(this.db, tx);
    // Both sources use one snapshot even when called outside a transaction.
    const busy = query
      .select({ startsAt: appointments.startsAt, endsAt: appointments.endsAt })
      .from(appointments)
      .where(
        and(
          eq(appointments.staffMemberId, staffMemberId),
          ne(appointments.status, 'cancelled'),
          lt(appointments.startsAt, period.endsAt),
          gt(appointments.endsAt, period.startsAt),
          excludeAppointmentId === undefined
            ? undefined
            : ne(appointments.id, excludeAppointmentId),
        ),
      )
      .unionAll(
        query
          .select({
            startsAt: scheduleBlocks.startsAt,
            endsAt: scheduleBlocks.endsAt,
          })
          .from(scheduleBlocks)
          .where(
            and(
              or(
                eq(scheduleBlocks.staffMemberId, staffMemberId),
                isNull(scheduleBlocks.staffMemberId),
              ),
              lt(scheduleBlocks.startsAt, period.endsAt),
              gt(scheduleBlocks.endsAt, period.startsAt),
            ),
          ),
      )
      .as('busy');
    return query.select().from(busy).orderBy(asc(busy.startsAt));
  }
}
