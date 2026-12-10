import { bookAppointmentUseCase } from '../../src/application/use-cases/booking/book-appointment.use-case.js';
import { getAvailableTimesUseCase } from '../../src/application/use-cases/booking/get-available-times.use-case.js';
import { getBookingOptionsUseCase } from '../../src/application/use-cases/booking/get-booking-options.use-case.js';
import type { Business } from '../../src/entities/models/business.js';
import type { Service } from '../../src/entities/models/service.js';
import type {
  StaffMember,
  WorkingHours,
} from '../../src/entities/models/staff-member.js';
import {
  MockAppointmentsRepository,
  MockBusinessRepository,
  MockClockService,
  MockCustomersRepository,
  MockServicesRepository,
  MockStaffMembersRepository,
  MockTransactionManagerService,
} from '../../src/testing/index.js';

export const HAIRCUT_ID = '7b0e9a4e-3c1d-4a52-9f0a-1c2d3e4f5a60';
export const ALEX_ID = '1f2e3d4c-5b6a-4978-8a9b-0c1d2e3f4a5b';

/** Monday 1 March 2027, 08:00 in London. London is on UTC until 28 March. */
export const NOW = new Date('2027-03-01T08:00:00Z');

export const business: Business = {
  name: 'Test Shop',
  timeZone: 'Europe/London',
  currency: 'GBP',
  slotIntervalMinutes: 15,
  bookingWindowDays: 30,
};

export const haircut: Service = {
  id: HAIRCUT_ID,
  name: 'Haircut',
  priceMinor: 2000,
  durationMinutes: 30,
  offered: true,
};

export const alex: StaffMember = {
  id: ALEX_ID,
  name: 'Alex',
  active: true,
  bookable: true,
};

/** Monday to Friday, 09:00 to 12:00 and 13:00 to 17:00. */
export const weekdayHours: WorkingHours[] = [1, 2, 3, 4, 5].flatMap(
  (weekday) => [
    {
      staffMemberId: ALEX_ID,
      weekday,
      startMinute: 9 * 60,
      endMinute: 12 * 60,
    },
    {
      staffMemberId: ALEX_ID,
      weekday,
      startMinute: 13 * 60,
      endMinute: 17 * 60,
    },
  ],
);

/** A shop with one service, one staff member who performs it, and no appointments. */
export function createShop() {
  const businessRepository = new MockBusinessRepository({ ...business });
  const servicesRepository = new MockServicesRepository([{ ...haircut }]);
  const staffMembersRepository = new MockStaffMembersRepository(
    [{ ...alex }],
    [{ staffMemberId: ALEX_ID, serviceId: HAIRCUT_ID }],
    weekdayHours.map((hours) => ({ ...hours })),
  );
  const customersRepository = new MockCustomersRepository();
  const appointmentsRepository = new MockAppointmentsRepository();
  const clockService = new MockClockService(NOW);

  return {
    businessRepository,
    servicesRepository,
    staffMembersRepository,
    customersRepository,
    appointmentsRepository,
    clockService,
    getBookingOptions: getBookingOptionsUseCase(
      businessRepository,
      servicesRepository,
      staffMembersRepository,
      clockService,
    ),
    getAvailableTimes: getAvailableTimesUseCase(
      businessRepository,
      servicesRepository,
      staffMembersRepository,
      appointmentsRepository,
      clockService,
    ),
    bookAppointment: bookAppointmentUseCase(
      businessRepository,
      servicesRepository,
      staffMembersRepository,
      customersRepository,
      appointmentsRepository,
      new MockTransactionManagerService(),
      clockService,
    ),
  };
}

/** A booking request for a haircut with Alex. Each call has a new request key. */
export function bookingAt(startsAt: string) {
  return {
    serviceId: HAIRCUT_ID,
    staffMemberId: ALEX_ID,
    startsAt: new Date(startsAt),
    customer: { name: 'Sam Example', email: 'sam@example.com' },
    requestKey: crypto.randomUUID(),
  };
}
