import {
  bookAppointmentUseCase,
  getAvailableTimesUseCase,
  getBookingOptionsUseCase,
  manageAppointmentsUseCase,
  manageBusinessUseCase,
  SystemClockService,
} from '@barber-shop/core';
import {
  MockAppointmentsRepository,
  MockBaselineRepository,
  MockBusinessRepository,
  MockClockService,
  MockCustomersRepository,
  MockServicesRepository,
  MockStaffMembersRepository,
} from '@barber-shop/core/testing';
import {
  AppointmentsRepository,
  BaselineRepository,
  BusinessRepository,
  CustomersRepository,
  ServicesRepository,
  StaffMembersRepository,
} from '@barber-shop/postgres';
import { createModule } from '@evyweb/ioctopus';

import type { DI_RETURN_TYPES } from '@/di/types';
import { bookAppointmentController } from '@/src/interface-adapters/controllers/booking/book-appointment.controller';
import { customerAppointmentsController } from '@/src/interface-adapters/controllers/booking/customer-appointments.controller';
import { getAvailableTimesController } from '@/src/interface-adapters/controllers/booking/get-available-times.controller';
import { getBookingOptionsController } from '@/src/interface-adapters/controllers/booking/get-booking-options.controller';
import { staffController } from '@/src/interface-adapters/controllers/staff/staff.controller';

/**
 * Joins the appointment packages to this app: the use cases come from the core
 * package and the repositories from the postgres package.
 */
export function createBookingModule() {
  const bookingModule = createModule<DI_RETURN_TYPES>();

  if (process.env.NODE_ENV === 'test') {
    const business = new MockBusinessRepository();
    const services = new MockServicesRepository();
    const staff = new MockStaffMembersRepository();
    const customers = new MockCustomersRepository();
    const appointments = new MockAppointmentsRepository();
    bookingModule.bind('IBusinessRepository').toValue(business);
    bookingModule.bind('IServicesRepository').toValue(services);
    bookingModule.bind('IStaffMembersRepository').toValue(staff);
    bookingModule.bind('ICustomersRepository').toValue(customers);
    bookingModule.bind('IAppointmentsRepository').toValue(appointments);
    bookingModule
      .bind('IBaselineRepository')
      .toValue(
        new MockBaselineRepository(
          business,
          services,
          staff,
          customers,
          appointments,
        ),
      );
    bookingModule
      .bind('IClockService')
      .toValue(new MockClockService(new Date()));
  } else {
    bookingModule
      .bind('IBaselineRepository')
      .toClass(BaselineRepository, ['Database']);
    bookingModule
      .bind('IBusinessRepository')
      .toClass(BusinessRepository, ['Database']);
    bookingModule
      .bind('IServicesRepository')
      .toClass(ServicesRepository, ['Database']);
    bookingModule
      .bind('IStaffMembersRepository')
      .toClass(StaffMembersRepository, ['Database']);
    bookingModule
      .bind('ICustomersRepository')
      .toClass(CustomersRepository, ['Database']);
    bookingModule
      .bind('IAppointmentsRepository')
      .toClass(AppointmentsRepository, ['Database']);
    bookingModule.bind('IClockService').toClass(SystemClockService);
  }

  bookingModule
    .bind('IGetBookingOptionsUseCase')
    .toHigherOrderFunction(getBookingOptionsUseCase, [
      'IBusinessRepository',
      'IServicesRepository',
      'IStaffMembersRepository',
      'IClockService',
    ]);
  bookingModule
    .bind('IGetAvailableTimesUseCase')
    .toHigherOrderFunction(getAvailableTimesUseCase, [
      'IBusinessRepository',
      'IServicesRepository',
      'IStaffMembersRepository',
      'IAppointmentsRepository',
      'IClockService',
    ]);
  bookingModule
    .bind('IBookAppointmentUseCase')
    .toHigherOrderFunction(bookAppointmentUseCase, [
      'IBusinessRepository',
      'IServicesRepository',
      'IStaffMembersRepository',
      'ICustomersRepository',
      'IAppointmentsRepository',
      'ITransactionManagerService',
      'IClockService',
    ]);

  bookingModule
    .bind('IManageAppointmentsUseCase')
    .toHigherOrderFunction(manageAppointmentsUseCase, [
      'IBaselineRepository',
      'IBusinessRepository',
      'IServicesRepository',
      'IStaffMembersRepository',
      'IAppointmentsRepository',
      'ICustomersRepository',
      'ITransactionManagerService',
      'IClockService',
    ]);
  bookingModule
    .bind('IManageBusinessUseCase')
    .toHigherOrderFunction(manageBusinessUseCase, [
      'IBaselineRepository',
      'IBusinessRepository',
      'IStaffMembersRepository',
      'ITransactionManagerService',
    ]);
  bookingModule
    .bind('ICustomerAppointmentsController')
    .toHigherOrderFunction(customerAppointmentsController, [
      'IAuthenticationService',
      'IManageAppointmentsUseCase',
    ]);
  bookingModule
    .bind('IStaffController')
    .toHigherOrderFunction(staffController, [
      'IAuthenticationService',
      'IAccountsRepository',
      'IManageBusinessUseCase',
      'IManageAppointmentsUseCase',
    ]);

  bookingModule
    .bind('IGetBookingOptionsController')
    .toHigherOrderFunction(getBookingOptionsController, [
      'IInstrumentationService',
      'IGetBookingOptionsUseCase',
    ]);
  bookingModule
    .bind('IGetAvailableTimesController')
    .toHigherOrderFunction(getAvailableTimesController, [
      'IInstrumentationService',
      'IGetAvailableTimesUseCase',
    ]);
  bookingModule
    .bind('IBookAppointmentController')
    .toHigherOrderFunction(bookAppointmentController, [
      'IInstrumentationService',
      'IBookAppointmentUseCase',
    ]);

  return bookingModule;
}
