import { randomUUID } from 'node:crypto';

import {
  bookAppointmentUseCase,
  getAvailableTimesUseCase,
  getBookingOptionsUseCase,
  type IClockService,
} from '@barber-shop/core';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';

import {
  AppointmentsRepository,
  BusinessRepository,
  CustomersRepository,
  schema,
  ServicesRepository,
  StaffMembersRepository,
  TransactionManagerService,
} from '../../src/index.js';
import { migrate } from '../../src/migrate.js';

const ADMIN_URL =
  process.env['DATABASE_URL'] ?? 'postgresql://app:app@127.0.0.1:5433/app';

export const HAIRCUT_ID = '7b0e9a4e-3c1d-4a52-9f0a-1c2d3e4f5a60';
export const ALEX_ID = '1f2e3d4c-5b6a-4978-8a9b-0c1d2e3f4a5b';
export const BLAKE_ID = '9c8b7a6d-5e4f-4321-8fed-cba987654321';

/** Monday 1 March 2027, 08:00 in London. */
export const NOW = new Date('2027-03-01T08:00:00Z');

async function withAdmin(
  run: (client: pg.Client) => Promise<void>,
): Promise<void> {
  const client = new pg.Client({ connectionString: ADMIN_URL });
  await client.connect();
  try {
    await run(client);
  } finally {
    await client.end();
  }
}

/**
 * Creates an empty database with the migrations applied, so that test files
 * can run at the same time without seeing each other's data.
 */
export async function createTestDatabase(applyMigrations = migrate) {
  const name = `test_${randomUUID().replaceAll('-', '')}`;
  await withAdmin(async (client) => {
    await client.query(`CREATE DATABASE ${name}`);
  });
  const url = new URL(ADMIN_URL);
  url.pathname = `/${name}`;
  const pool = new pg.Pool({ connectionString: url.toString(), max: 20 });
  const db = drizzle({ client: pool });
  await applyMigrations(db);

  return {
    db,
    pool,
    async drop() {
      await pool.end();
      await withAdmin(async (client) => {
        await client.query(`DROP DATABASE ${name} WITH (FORCE)`);
      });
    },
  };
}

type TestDatabase = Awaited<ReturnType<typeof createTestDatabase>>;

/** A shop with a haircut that Alex and Blake perform, Monday to Friday, 09:00 to 17:00. */
export async function seedShop({ db }: TestDatabase): Promise<void> {
  await db.insert(schema.business).values({
    name: 'Test Shop',
    timeZone: 'Europe/London',
    currency: 'GBP',
    slotIntervalMinutes: 15,
    bookingWindowDays: 30,
  });
  await db.insert(schema.services).values({
    id: HAIRCUT_ID,
    name: 'Haircut',
    priceMinor: 2000,
    durationMinutes: 30,
  });
  for (const [id, name] of [
    [ALEX_ID, 'Alex'],
    [BLAKE_ID, 'Blake'],
  ] as const) {
    await db.insert(schema.staffMembers).values({ id, name });
    await db
      .insert(schema.serviceAssignments)
      .values({ staffMemberId: id, serviceId: HAIRCUT_ID });
    await db.insert(schema.workingHours).values(
      [1, 2, 3, 4, 5].map((weekday) => ({
        staffMemberId: id,
        weekday,
        startMinute: 9 * 60,
        endMinute: 17 * 60,
      })),
    );
  }
}

/** The use cases of the core package, running on the real repositories. */
export function createUseCases({ db }: TestDatabase) {
  const businessRepository = new BusinessRepository(db);
  const servicesRepository = new ServicesRepository(db);
  const staffMembersRepository = new StaffMembersRepository(db);
  const customersRepository = new CustomersRepository(db);
  const appointmentsRepository = new AppointmentsRepository(db);
  const clockService: IClockService = { now: () => NOW };

  return {
    appointmentsRepository,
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
      new TransactionManagerService(db),
      clockService,
    ),
  };
}

/** A booking request for a haircut. Each call has a new request key. */
export function bookingAt(startsAt: string, staffMemberId = ALEX_ID) {
  return {
    serviceId: HAIRCUT_ID,
    staffMemberId,
    startsAt: new Date(startsAt),
    customer: { name: 'Sam Example', email: 'sam@example.com' },
    requestKey: randomUUID(),
  };
}
