import type { Appointment } from '../../entities/models/appointment.js';
import type { ITransaction } from '../../entities/models/transaction.interface.js';
import type { TimeInterval } from '../../entities/rules/availability.js';

export interface IAppointmentsRepository {
  /**
   * Saves a new appointment.
   *
   * Throws SlotUnavailableError with reason "taken" when it overlaps another
   * appointment of the same staff member that is not cancelled. The
   * implementation must guarantee this even when two requests arrive together.
   *
   * Throws DuplicateRequestError when the request key was already used.
   */
  createAppointment(
    appointment: Appointment,
    tx?: ITransaction,
  ): Promise<Appointment>;
  findAppointmentByRequestKey(
    requestKey: string,
    tx?: ITransaction,
  ): Promise<Appointment | undefined>;
  /**
   * Non-cancelled appointments, staff time off and business closures that
   * overlap the given period. Only the specified appointment may be excluded.
   */
  listBusyIntervals(
    staffMemberId: string,
    period: TimeInterval,
    tx?: ITransaction,
    excludeAppointmentId?: string,
  ): Promise<TimeInterval[]>;
}
