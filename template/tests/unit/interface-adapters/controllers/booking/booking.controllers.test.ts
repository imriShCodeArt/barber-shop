import {
  BusinessNotSetUpError,
  NotBookableError,
  SlotUnavailableError,
} from '@barber-shop/core';
import type {
  MockBusinessRepository,
  MockClockService,
  MockServicesRepository,
  MockStaffMembersRepository,
} from '@barber-shop/core/testing';
import { beforeAll, describe, expect, it } from 'vitest';

import { getInjection } from '@/di/container';
import { InputParseError } from '@/src/entities/errors/common';

const HAIRCUT_ID = '7b0e9a4e-3c1d-4a52-9f0a-1c2d3e4f5a60';
const ALEX_ID = '1f2e3d4c-5b6a-4978-8a9b-0c1d2e3f4a5b';

const getBookingOptionsController = getInjection(
  'IGetBookingOptionsController',
);
const getAvailableTimesController = getInjection(
  'IGetAvailableTimesController',
);
const bookAppointmentController = getInjection('IBookAppointmentController');

// In tests the container supplies the in-memory repositories of the core package.
const businessRepository = getInjection(
  'IBusinessRepository',
) as MockBusinessRepository;
const servicesRepository = getInjection(
  'IServicesRepository',
) as MockServicesRepository;
const staffMembersRepository = getInjection(
  'IStaffMembersRepository',
) as MockStaffMembersRepository;
const clockService = getInjection('IClockService') as MockClockService;

function booking(startsAt: string) {
  return {
    serviceId: HAIRCUT_ID,
    staffMemberId: ALEX_ID,
    startsAt,
    name: 'Sam Example',
    email: 'sam@example.com',
    phone: '',
    requestKey: crypto.randomUUID(),
  };
}

describe('before the business is set up', () => {
  it('getBookingOptionsController refuses', async () => {
    await expect(getBookingOptionsController()).rejects.toBeInstanceOf(
      BusinessNotSetUpError,
    );
  });
});

describe('with a business', () => {
  beforeAll(() => {
    // Monday 1 March 2027, 08:00 in London.
    clockService.current = new Date('2027-03-01T08:00:00Z');
    businessRepository.business = {
      name: 'Test Shop',
      timeZone: 'Europe/London',
      currency: 'GBP',
      slotIntervalMinutes: 30,
      bookingWindowDays: 30,
    };
    servicesRepository.services.push({
      id: HAIRCUT_ID,
      name: 'Haircut',
      priceMinor: 2000,
      durationMinutes: 30,
      offered: true,
    });
    staffMembersRepository.staffMembers.push({
      id: ALEX_ID,
      name: 'Alex',
      active: true,
      bookable: true,
    });
    staffMembersRepository.assignments.push({
      staffMemberId: ALEX_ID,
      serviceId: HAIRCUT_ID,
    });
    // Mondays, 09:00 to 11:00.
    staffMembersRepository.workingHours.push({
      staffMemberId: ALEX_ID,
      weekday: 1,
      startMinute: 9 * 60,
      endMinute: 11 * 60,
    });
  });

  it('getBookingOptionsController shapes the options for the page', async () => {
    expect(await getBookingOptionsController()).toEqual({
      businessName: 'Test Shop',
      timeZone: 'Europe/London',
      currency: 'GBP',
      firstDate: '2027-03-01',
      lastDate: '2027-03-31',
      services: [
        {
          id: HAIRCUT_ID,
          name: 'Haircut',
          priceMinor: 2000,
          durationMinutes: 30,
          staffMembers: [{ id: ALEX_ID, name: 'Alex' }],
        },
      ],
    });
  });

  it('getAvailableTimesController returns the free times as ISO instants', async () => {
    const times = await getAvailableTimesController({
      serviceId: HAIRCUT_ID,
      staffMemberId: ALEX_ID,
      date: '2027-03-01',
    });

    expect(times).toEqual([
      '2027-03-01T09:00:00.000Z',
      '2027-03-01T09:30:00.000Z',
      '2027-03-01T10:00:00.000Z',
      '2027-03-01T10:30:00.000Z',
    ]);
  });

  it('getAvailableTimesController refuses malformed input', async () => {
    await expect(
      getAvailableTimesController({
        serviceId: HAIRCUT_ID,
        staffMemberId: ALEX_ID,
      }),
    ).rejects.toBeInstanceOf(InputParseError);
    await expect(
      getAvailableTimesController({
        serviceId: HAIRCUT_ID,
        staffMemberId: ALEX_ID,
        date: 'tomorrow',
      }),
    ).rejects.toBeInstanceOf(InputParseError);
  });

  it('getAvailableTimesController refuses a staff member who does not perform the service', async () => {
    await expect(
      getAvailableTimesController({
        serviceId: HAIRCUT_ID,
        staffMemberId: crypto.randomUUID(),
        date: '2027-03-01',
      }),
    ).rejects.toBeInstanceOf(NotBookableError);
  });

  it('bookAppointmentController books and shapes the appointment for the page', async () => {
    const request = booking('2027-03-01T09:00:00.000Z');

    const appointment = await bookAppointmentController(request);

    expect(appointment).toEqual({
      id: expect.any(String),
      startsAt: '2027-03-01T09:00:00.000Z',
      endsAt: '2027-03-01T09:30:00.000Z',
      priceMinor: 2000,
      currency: 'GBP',
      durationMinutes: 30,
    });
    // The same request again returns the same appointment.
    expect(await bookAppointmentController(request)).toEqual(appointment);
    expect(
      await getAvailableTimesController({
        serviceId: HAIRCUT_ID,
        staffMemberId: ALEX_ID,
        date: '2027-03-01',
      }),
    ).not.toContain('2027-03-01T09:00:00.000Z');
  });

  it('bookAppointmentController accepts a phone number instead of an email', async () => {
    await expect(
      bookAppointmentController({
        ...booking('2027-03-01T10:00:00.000Z'),
        email: '',
        phone: '020 7946 0000',
      }),
    ).resolves.toBeDefined();
  });

  it('bookAppointmentController refuses a time that is taken', async () => {
    const error = await bookAppointmentController(
      booking('2027-03-01T09:00:00.000Z'),
    ).catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(SlotUnavailableError);
    expect((error as SlotUnavailableError).reason).toBe('taken');
  });

  it.each([
    ['no way to reach the customer', { email: '', phone: '' }],
    ['no name', { name: '   ' }],
    ['an invalid email', { email: 'not-an-email' }],
    ['a start time that is not an instant', { startsAt: '2027-03-01 10:30' }],
    ['a missing request key', { requestKey: undefined }],
  ])('bookAppointmentController refuses %s', async (_case, change) => {
    await expect(
      bookAppointmentController({
        ...booking('2027-03-01T10:30:00.000Z'),
        ...change,
      }),
    ).rejects.toBeInstanceOf(InputParseError);
  });
});
