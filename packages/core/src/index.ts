// Models
export * from './entities/models/appointment.js';
export * from './entities/models/baseline.js';
export * from './entities/models/business.js';
export * from './entities/models/customer.js';
export * from './entities/models/service.js';
export * from './entities/models/staff-member.js';
export type { ITransaction } from './entities/models/transaction.interface.js';

// Errors
export * from './entities/errors/baseline.js';
export * from './entities/errors/booking.js';
export * from './entities/errors/common.js';

// Rules
export type {
  StartProblem,
  TimeInterval,
  WorkInterval,
} from './entities/rules/availability.js';

// Interfaces that an infrastructure package implements
export type { IAppointmentsRepository } from './application/repositories/appointments.repository.interface.js';
export type {
  AppointmentChanges,
  IBaselineRepository,
} from './application/repositories/baseline.repository.interface.js';
export type { IBusinessRepository } from './application/repositories/business.repository.interface.js';
export type { ICustomersRepository } from './application/repositories/customers.repository.interface.js';
export type { IServicesRepository } from './application/repositories/services.repository.interface.js';
export type { IStaffMembersRepository } from './application/repositories/staff-members.repository.interface.js';
export type { IClockService } from './application/services/clock.service.interface.js';
export type { ITransactionManagerService } from './application/services/transaction-manager.service.interface.js';
export { SystemClockService } from './application/services/system-clock.service.js';

// Use cases
export * from './application/use-cases/booking/book-appointment.use-case.js';
export * from './application/use-cases/booking/get-available-times.use-case.js';
export * from './application/use-cases/booking/get-booking-options.use-case.js';
export * from './application/use-cases/booking/manage-appointments.use-case.js';
export * from './application/use-cases/business/manage-business.use-case.js';
