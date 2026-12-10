import {
  DuplicateRequestError,
  SlotUnavailableError,
  type Appointment,
  type AppointmentStatus,
  type IAppointmentsRepository,
  type ITransaction,
  type TimeInterval,
} from '@barber-shop/core';
import { and, asc, eq, gt, lt, ne } from 'drizzle-orm';

import {
  brokeConstraint,
  executor,
  type BookingDatabase,
} from '../database.js';
import { appointments } from '../schema.js';

type Row = typeof appointments.$inferSelect;

const toAppointment = (row: Row): Appointment => ({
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
  ): Promise<TimeInterval[]> {
    return executor(this.db, tx)
      .select({ startsAt: appointments.startsAt, endsAt: appointments.endsAt })
      .from(appointments)
      .where(
        and(
          eq(appointments.staffMemberId, staffMemberId),
          ne(appointments.status, 'cancelled'),
          lt(appointments.startsAt, period.endsAt),
          gt(appointments.endsAt, period.startsAt),
        ),
      )
      .orderBy(asc(appointments.startsAt));
  }
}
