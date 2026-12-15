import type {
  IAppointmentsRepository,
  IBaselineRepository,
  IBookAppointmentUseCase,
  IBusinessRepository,
  IClockService,
  ICustomersRepository,
  IGetAvailableTimesUseCase,
  IGetBookingOptionsUseCase,
  IManageAppointmentsUseCase,
  IManageBusinessUseCase,
  IServicesRepository,
  IStaffMembersRepository,
  ITransactionManagerService,
} from '@clearweb/rails';

import type { Database } from '@/drizzle';
import type { IAccountsRepository } from '@/src/application/repositories/accounts.repository.interface';
import type { IOwnerPasswordSetupRepository } from '@/src/application/repositories/owner-password-setup.repository.interface';
import type { IPresentationRepository } from '@/src/application/repositories/presentation.repository.interface';
import type { IAuthenticationService } from '@/src/application/services/authentication.service.interface';
import type { ICrashReporterService } from '@/src/application/services/crash-reporter.service.interface';
import type { IInstrumentationService } from '@/src/application/services/instrumentation.service.interface';
import type { ISignInAttemptsService } from '@/src/application/services/sign-in-attempts.service.interface';
import type { ISetOwnerPasswordUseCase } from '@/src/application/use-cases/auth/set-owner-password.use-case';
import type { IPresentationUseCase } from '@/src/application/use-cases/presentation/presentation.use-case';
import type { ISignInUseCase } from '@/src/application/use-cases/auth/sign-in.use-case';
import type { ISignOutUseCase } from '@/src/application/use-cases/auth/sign-out.use-case';
import type { ISignUpUseCase } from '@/src/application/use-cases/auth/sign-up.use-case';
import type { IGetAccountController } from '@/src/interface-adapters/controllers/auth/get-account.controller';
import type { ISetOwnerPasswordController } from '@/src/interface-adapters/controllers/auth/set-owner-password.controller';
import type { ISignInController } from '@/src/interface-adapters/controllers/auth/sign-in.controller';
import type { ISignOutController } from '@/src/interface-adapters/controllers/auth/sign-out.controller';
import type { ISignUpController } from '@/src/interface-adapters/controllers/auth/sign-up.controller';
import type { IBookAppointmentController } from '@/src/interface-adapters/controllers/booking/book-appointment.controller';
import type { ICustomerAppointmentsController } from '@/src/interface-adapters/controllers/booking/customer-appointments.controller';
import type { IGetAvailableTimesController } from '@/src/interface-adapters/controllers/booking/get-available-times.controller';
import type { IGetBookingOptionsController } from '@/src/interface-adapters/controllers/booking/get-booking-options.controller';
import type { IPresentationController } from '@/src/interface-adapters/controllers/presentation/presentation.controller';
import type { IStaffController } from '@/src/interface-adapters/controllers/staff/staff.controller';

/**
 * Everything the container can supply, by name. The modules in di/modules
 * bind each name, and the compiler checks every binding against this list.
 */
export interface DI_RETURN_TYPES {
  // Database
  Database: Database;

  // Services
  IAuthenticationService: IAuthenticationService;
  IClockService: IClockService;
  ICrashReporterService: ICrashReporterService;
  IInstrumentationService: IInstrumentationService;
  ISignInAttemptsService: ISignInAttemptsService;
  ITransactionManagerService: ITransactionManagerService;

  // Repositories
  IAccountsRepository: IAccountsRepository;
  IAppointmentsRepository: IAppointmentsRepository;
  IBaselineRepository: IBaselineRepository;
  IBusinessRepository: IBusinessRepository;
  ICustomersRepository: ICustomersRepository;
  IOwnerPasswordSetupRepository: IOwnerPasswordSetupRepository;
  IPresentationRepository: IPresentationRepository;
  IServicesRepository: IServicesRepository;
  IStaffMembersRepository: IStaffMembersRepository;

  // Use cases
  IBookAppointmentUseCase: IBookAppointmentUseCase;
  IGetAvailableTimesUseCase: IGetAvailableTimesUseCase;
  IGetBookingOptionsUseCase: IGetBookingOptionsUseCase;
  IManageAppointmentsUseCase: IManageAppointmentsUseCase;
  IManageBusinessUseCase: IManageBusinessUseCase;
  IPresentationUseCase: IPresentationUseCase;
  ISetOwnerPasswordUseCase: ISetOwnerPasswordUseCase;
  ISignInUseCase: ISignInUseCase;
  ISignOutUseCase: ISignOutUseCase;
  ISignUpUseCase: ISignUpUseCase;

  // Controllers
  IBookAppointmentController: IBookAppointmentController;
  ICustomerAppointmentsController: ICustomerAppointmentsController;
  IGetAccountController: IGetAccountController;
  IGetAvailableTimesController: IGetAvailableTimesController;
  IGetBookingOptionsController: IGetBookingOptionsController;
  IPresentationController: IPresentationController;
  ISetOwnerPasswordController: ISetOwnerPasswordController;
  ISignInController: ISignInController;
  ISignOutController: ISignOutController;
  ISignUpController: ISignUpController;
  IStaffController: IStaffController;
}
