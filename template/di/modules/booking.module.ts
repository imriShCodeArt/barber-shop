import {
  bookAppointmentUseCase,
  getAvailableTimesUseCase,
  getBookingOptionsUseCase,
  SystemClockService,
} from '@barber-shop/core';
import {
  MockAppointmentsRepository,
  MockBusinessRepository,
  MockClockService,
  MockCustomersRepository,
  MockServicesRepository,
  MockStaffMembersRepository,
} from '@barber-shop/core/testing';
import {
  AppointmentsRepository,
  BusinessRepository,
  CustomersRepository,
  ServicesRepository,
  StaffMembersRepository,
} from '@barber-shop/postgres';
import { createModule } from '@evyweb/ioctopus';

import type { DI_RETURN_TYPES } from '@/di/types';
import { bookAppointmentController } from '@/src/interface-adapters/controllers/booking/book-appointment.controller';
import { getAvailableTimesController } from '@/src/interface-adapters/controllers/booking/get-available-times.controller';
import { getBookingOptionsController } from '@/src/interface-adapters/controllers/booking/get-booking-options.controller';

/**
 * Joins the appointment packages to this app: the use cases come from the core
 * package and the repositories from the postgres package.
 */
export function createBookingModule() {
  const bookingModule = createModule<DI_RETURN_TYPES>();

  if (process.env.NODE_ENV === 'test') {
    bookingModule.bind('IBusinessRepository').toClass(MockBusinessRepository);
    bookingModule.bind('IServicesRepository').toClass(MockServicesRepository);
    bookingModule
      .bind('IStaffMembersRepository')
      .toClass(MockStaffMembersRepository);
    bookingModule.bind('ICustomersRepository').toClass(MockCustomersRepository);
    bookingModule
      .bind('IAppointmentsRepository')
      .toClass(MockAppointmentsRepository);
    bookingModule
      .bind('IClockService')
      .toValue(new MockClockService(new Date()));
  } else {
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
