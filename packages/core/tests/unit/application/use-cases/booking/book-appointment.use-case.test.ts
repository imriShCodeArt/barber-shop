import { describe, expect, it } from 'vitest';

import {
  NotBookableError,
  SlotUnavailableError,
} from '../../../../../src/entities/errors/booking.js';
import {
  BusinessNotSetUpError,
  InputParseError,
} from '../../../../../src/entities/errors/common.js';
import {
  ALEX_ID,
  bookingAt,
  createShop,
  HAIRCUT_ID,
} from '../../../support.js';

/** Expects the booking to be refused for the given reason, with nothing saved. */
async function expectRefused(
  shop: ReturnType<typeof createShop>,
  request: ReturnType<typeof bookingAt>,
  reason: string,
) {
  const before = shop.appointmentsRepository.appointments.length;
  const customersBefore = shop.customersRepository.customers.length;

  await expect(shop.bookAppointment(request)).rejects.toMatchObject({
    name: 'SlotUnavailableError',
    reason,
  });
  expect(shop.appointmentsRepository.appointments).toHaveLength(before);
  expect(shop.customersRepository.customers).toHaveLength(customersBefore);
}

describe('bookAppointmentUseCase', () => {
  it('books a free time and records the customer', async () => {
    const shop = createShop();

    const appointment = await shop.bookAppointment(
      bookingAt('2027-03-01T10:00Z'),
    );

    expect(appointment).toMatchObject({
      serviceId: HAIRCUT_ID,
      staffMemberId: ALEX_ID,
      startsAt: new Date('2027-03-01T10:00Z'),
      endsAt: new Date('2027-03-01T10:30Z'),
      status: 'confirmed',
    });
    expect(shop.appointmentsRepository.appointments).toEqual([appointment]);
    expect(shop.customersRepository.customers).toEqual([
      {
        id: appointment.customerId,
        name: 'Sam Example',
        email: 'sam@example.com',
        phone: null,
      },
    ]);
  });

  it('keeps the price and duration agreed at booking when the service changes later', async () => {
    const shop = createShop();
    const appointment = await shop.bookAppointment(
      bookingAt('2027-03-01T10:00Z'),
    );

    const service = shop.servicesRepository.services[0]!;
    service.priceMinor = 9900;
    service.durationMinutes = 90;

    expect(shop.appointmentsRepository.appointments[0]).toMatchObject({
      priceMinor: 2000,
      currency: 'GBP',
      durationMinutes: 30,
      endsAt: appointment.endsAt,
    });
  });

  it('refuses a time that overlaps another appointment of the same staff member', async () => {
    const shop = createShop();
    await shop.bookAppointment(bookingAt('2027-03-01T10:00Z'));

    await expectRefused(shop, bookingAt('2027-03-01T10:15Z'), 'taken');
    await expectRefused(shop, bookingAt('2027-03-01T10:00Z'), 'taken');
  });

  it('allows appointments that follow each other without a gap', async () => {
    const shop = createShop();
    await shop.bookAppointment(bookingAt('2027-03-01T10:00Z'));

    await shop.bookAppointment(bookingAt('2027-03-01T10:30Z'));
    await shop.bookAppointment(bookingAt('2027-03-01T09:30Z'));

    expect(shop.appointmentsRepository.appointments).toHaveLength(3);
  });

  it('allows a time that a cancelled appointment had taken', async () => {
    const shop = createShop();
    const first = await shop.bookAppointment(bookingAt('2027-03-01T10:00Z'));
    first.status = 'cancelled';

    await expect(
      shop.bookAppointment(bookingAt('2027-03-01T10:00Z')),
    ).resolves.toMatchObject({
      status: 'confirmed',
    });
  });

  it('refuses times that break the booking rules', async () => {
    const shop = createShop();

    await expectRefused(shop, bookingAt('2027-03-01T08:00Z'), 'past');
    await expectRefused(shop, bookingAt('2027-03-01T10:10Z'), 'off_grid');
    await expectRefused(shop, bookingAt('2027-03-01T12:00Z'), 'outside_hours');
    await expectRefused(shop, bookingAt('2027-03-01T16:45Z'), 'outside_hours');
    await expectRefused(shop, bookingAt('2027-04-01T10:00Z'), 'outside_window');
  });

  it('returns the first appointment when the same request is sent again', async () => {
    const shop = createShop();
    const request = bookingAt('2027-03-01T10:00Z');

    const first = await shop.bookAppointment(request);
    const second = await shop.bookAppointment(request);

    expect(second).toEqual(first);
    expect(shop.appointmentsRepository.appointments).toHaveLength(1);
    expect(shop.customersRepository.customers).toHaveLength(1);
  });

  describe('when the service cannot be booked with the staff member', () => {
    const cases: Array<
      [string, (shop: ReturnType<typeof createShop>) => void]
    > = [
      [
        'the service is no longer offered',
        (shop) => (shop.servicesRepository.services[0]!.offered = false),
      ],
      [
        'the staff member is not active',
        (shop) => (shop.staffMembersRepository.staffMembers[0]!.active = false),
      ],
      [
        'the staff member cannot be booked by customers',
        (shop) =>
          (shop.staffMembersRepository.staffMembers[0]!.bookable = false),
      ],
      [
        'the staff member does not perform the service',
        (shop) => (shop.staffMembersRepository.assignments = []),
      ],
      [
        'the service does not exist',
        (shop) => (shop.servicesRepository.services = []),
      ],
    ];

    it.each(cases)('refuses when %s', async (_name, change) => {
      const shop = createShop();
      change(shop);

      await expect(
        shop.bookAppointment(bookingAt('2027-03-01T10:00Z')),
      ).rejects.toBeInstanceOf(NotBookableError);
      expect(shop.appointmentsRepository.appointments).toHaveLength(0);
    });
  });

  it('refuses when the business has not been set up', async () => {
    const shop = createShop();
    shop.businessRepository.business = undefined;

    await expect(
      shop.bookAppointment(bookingAt('2027-03-01T10:00Z')),
    ).rejects.toBeInstanceOf(BusinessNotSetUpError);
  });

  it('refuses malformed input', async () => {
    const shop = createShop();
    const request = bookingAt('2027-03-01T10:00Z');

    const malformed = [
      { ...request, serviceId: 'not-an-id' },
      { ...request, requestKey: '' },
      { ...request, customer: { name: 'Sam Example' } },
      { ...request, customer: { name: '   ', email: 'sam@example.com' } },
      { ...request, customer: { name: 'Sam Example', email: 'not-an-email' } },
    ];
    for (const input of malformed) {
      await expect(shop.bookAppointment(input)).rejects.toBeInstanceOf(
        InputParseError,
      );
    }
    expect(shop.appointmentsRepository.appointments).toHaveLength(0);
  });

  it('accepts a phone number as the only contact', async () => {
    const shop = createShop();
    const request = {
      ...bookingAt('2027-03-01T10:00Z'),
      customer: { name: 'Sam Example', phone: '+44 20 7946 0000' },
    };

    await shop.bookAppointment(request);

    expect(shop.customersRepository.customers[0]).toMatchObject({
      email: null,
      phone: '+44 20 7946 0000',
    });
  });

  it('reports a slot that the repository refuses as taken', async () => {
    const shop = createShop();
    // Another request saved an overlapping appointment after this one checked.
    shop.appointmentsRepository.listBusyIntervals = async () => [];
    shop.appointmentsRepository.createAppointment = async () => {
      throw new SlotUnavailableError('taken');
    };

    await expect(
      shop.bookAppointment(bookingAt('2027-03-01T10:00Z')),
    ).rejects.toMatchObject({
      reason: 'taken',
    });
  });
});
