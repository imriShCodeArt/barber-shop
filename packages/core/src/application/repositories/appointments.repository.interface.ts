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
   * The intervals of a staff member's appointments that are not cancelled and
   * overlap the given period.
   */
  listBusyIntervals(
    staffMemberId: string,
    period: TimeInterval,
    tx?: ITransaction,
  ): Promise<TimeInterval[]>;
}
