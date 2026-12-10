import { randomUUID } from 'node:crypto';

import { SlotUnavailableError, type Appointment } from '@barber-shop/core';
import { count } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { schema } from '../../src/index.js';
import { migrate } from '../../src/migrate.js';
import {
  ALEX_ID,
  BLAKE_ID,
  bookingAt,
  createTestDatabase,
  createUseCases,
  HAIRCUT_ID,
  NOW,
  seedShop,
} from './support.js';

let database: Awaited<ReturnType<typeof createTestDatabase>>;
let shop: ReturnType<typeof createUseCases>;

async function rowCounts() {
  const [appointments] = await database.db
    .select({ n: count() })
    .from(schema.appointments);
  const [customers] = await database.db
    .select({ n: count() })
    .from(schema.customers);
  return { appointments: appointments!.n, customers: customers!.n };
}

beforeAll(async () => {
  database = await createTestDatabase();
  await seedShop(database);
  shop = createUseCases(database);
});

afterAll(async () => {
  await database.drop();
});

beforeEach(async () => {
  await database.db.delete(schema.appointments);
  await database.db.delete(schema.customers);
});

describe('migrate', () => {
  it('can run again on a database that is already up to date', async () => {
    await expect(migrate(database.db)).resolves.toBeUndefined();
  });
});

describe('booking on PostgreSQL', () => {
  it('lists the booking options from the database', async () => {
    const options = await shop.getBookingOptions();

    expect(options.business).toEqual({
      name: 'Test Shop',
      timeZone: 'Europe/London',
      currency: 'GBP',
      slotIntervalMinutes: 15,
      bookingWindowDays: 30,
    });
    expect(options.services).toEqual([
      {
        id: HAIRCUT_ID,
        name: 'Haircut',
        priceMinor: 2000,
        durationMinutes: 30,
        offered: true,
        staffMembers: [
          { id: ALEX_ID, name: 'Alex' },
          { id: BLAKE_ID, name: 'Blake' },
        ],
      },
    ]);
  });

  it('saves a booking and stops offering its time', async () => {
    const appointment = await shop.bookAppointment(
      bookingAt('2027-03-01T10:00Z'),
    );

    expect(appointment).toMatchObject({
      startsAt: new Date('2027-03-01T10:00Z'),
      endsAt: new Date('2027-03-01T10:30Z'),
      priceMinor: 2000,
      currency: 'GBP',
      status: 'confirmed',
    });
    expect(
      await shop.appointmentsRepository.findAppointmentByRequestKey(
        appointment.requestKey,
      ),
    ).toEqual(appointment);

    const times = await shop.getAvailableTimes({
      serviceId: HAIRCUT_ID,
      staffMemberId: ALEX_ID,
      date: '2027-03-01',
    });
    expect(times).not.toContainEqual(new Date('2027-03-01T10:00Z'));
    expect(times).toContainEqual(new Date('2027-03-01T10:30Z'));
  });

  it('refuses an overlapping booking and saves nothing for it', async () => {
    await shop.bookAppointment(bookingAt('2027-03-01T10:00Z'));

    await expect(
      shop.bookAppointment(bookingAt('2027-03-01T10:15Z')),
    ).rejects.toMatchObject({
      name: 'SlotUnavailableError',
      reason: 'taken',
    });
    expect(await rowCounts()).toEqual({ appointments: 1, customers: 1 });
  });

  it('allows the same time with another staff member, and back-to-back times', async () => {
    await shop.bookAppointment(bookingAt('2027-03-01T10:00Z'));

    await shop.bookAppointment(bookingAt('2027-03-01T10:00Z', BLAKE_ID));
    await shop.bookAppointment(bookingAt('2027-03-01T10:30Z'));
    await shop.bookAppointment(bookingAt('2027-03-01T09:30Z'));

    expect((await rowCounts()).appointments).toBe(4);
  });
});

describe('two requests at the same moment', () => {
  it('lets exactly one of many simultaneous bookings for one slot succeed', async () => {
    const attempts = Array.from({ length: 12 }, () =>
      shop.bookAppointment(bookingAt('2027-03-01T10:00Z')),
    );

    const results = await Promise.allSettled(attempts);

    const booked = results.filter((result) => result.status === 'fulfilled');
    const refused = results.filter((result) => result.status === 'rejected');
    expect(booked).toHaveLength(1);
    expect(refused).toHaveLength(11);
    for (const result of refused) {
      expect(result.reason).toBeInstanceOf(SlotUnavailableError);
      expect(result.reason).toMatchObject({ reason: 'taken' });
    }
    // The refused requests left no customer behind.
    expect(await rowCounts()).toEqual({ appointments: 1, customers: 1 });
  });

  it('lets one of two simultaneous bookings that only partly overlap succeed', async () => {
    const results = await Promise.allSettled([
      shop.bookAppointment(bookingAt('2027-03-01T10:00Z')),
      shop.bookAppointment(bookingAt('2027-03-01T10:15Z')),
    ]);

    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    expect(await rowCounts()).toEqual({ appointments: 1, customers: 1 });
  });

  it('creates one appointment when the same request is sent several times at once', async () => {
    const request = bookingAt('2027-03-01T10:00Z');

    const appointments = await Promise.all(
      Array.from({ length: 6 }, () => shop.bookAppointment(request)),
    );

    expect(
      new Set(appointments.map((appointment) => appointment.id)).size,
    ).toBe(1);
    expect(await rowCounts()).toEqual({ appointments: 1, customers: 1 });
  });
});

describe('the database constraint', () => {
  async function insertAppointment(
    startsAt: string,
    status: Appointment['status'] = 'confirmed',
  ) {
    const customerId = randomUUID();
    await database.db.insert(schema.customers).values({
      id: customerId,
      name: 'Sam Example',
      phone: '+44 20 7946 0000',
    });
    const start = new Date(startsAt);
    return shop.appointmentsRepository.createAppointment({
      id: randomUUID(),
      customerId,
      serviceId: HAIRCUT_ID,
      staffMemberId: ALEX_ID,
      startsAt: start,
      endsAt: new Date(start.getTime() + 30 * 60_000),
      priceMinor: 2000,
      currency: 'GBP',
      durationMinutes: 30,
      status,
      requestKey: randomUUID(),
      createdAt: NOW,
    });
  }

  it('rejects an overlapping appointment that skipped the checks in the use case', async () => {
    await insertAppointment('2027-03-01T10:00Z');

    await expect(insertAppointment('2027-03-01T10:15Z')).rejects.toBeInstanceOf(
      SlotUnavailableError,
    );
    await expect(insertAppointment('2027-03-01T10:30Z')).resolves.toBeDefined();
  });

  it('ignores cancelled appointments', async () => {
    await insertAppointment('2027-03-01T10:00Z', 'cancelled');

    await expect(insertAppointment('2027-03-01T10:00Z')).resolves.toBeDefined();
  });
});
