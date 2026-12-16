import { createHash, randomUUID } from 'node:crypto';
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

import {
  AccessDeniedError,
  GuestBookingTokenExpiredError,
  manageAppointmentsUseCase,
  SlotUnavailableError,
  type Appointment,
  type ITransaction,
  type TimeInterval,
} from '@clearweb/rails';
import { eq, sql } from 'drizzle-orm';
import { migrate as runMigrations } from 'drizzle-orm/node-postgres/migrator';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { executor } from '../../src/database.js';
import {
  AppointmentsRepository,
  BaselineRepository,
  BusinessRepository,
  CustomersRepository,
  schema,
  ServicesRepository,
  StaffMembersRepository,
  TransactionManagerService,
  type BookingDatabase,
} from '../../src/index.js';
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

const time = (hhmm: string) => new Date(`2027-03-01T${hhmm}:00Z`);
const interval = (from: string, to: string): TimeInterval => ({
  startsAt: time(from),
  endsAt: time(to),
});

async function migratePhaseTwo(db: BookingDatabase): Promise<void> {
  const folder = await mkdtemp(join(tmpdir(), 'booking-phase-two-'));
  try {
    const meta = join(folder, 'meta');
    await mkdir(meta);
    const migrations = new URL('../../migrations/', import.meta.url);
    const journal = JSON.parse(
      await readFile(new URL('meta/_journal.json', migrations), 'utf8'),
    );
    journal.entries = journal.entries.filter(
      ({ idx }: { idx: number }) => idx < 2,
    );
    await writeFile(join(meta, '_journal.json'), JSON.stringify(journal));
    for (const { tag } of journal.entries) {
      await copyFile(
        new URL(`${tag}.sql`, migrations),
        join(folder, `${tag}.sql`),
      );
    }
    await runMigrations(db, {
      migrationsFolder: folder,
      migrationsTable: '__booking_migrations',
    });
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

it('upgrades a populated Phase 2 database without changing its appointments or overlap constraint', async () => {
  const phaseTwo = await createTestDatabase(migratePhaseTwo);
  try {
    await seedShop(phaseTwo);
    const appointments = new AppointmentsRepository(phaseTwo.db);
    const customers = new CustomersRepository(phaseTwo.db);
    const { id: customerId } = await customers.createCustomer({
      id: randomUUID(),
      name: 'Sam Example',
      email: 'sam@example.com',
      phone: null,
    });
    const original: Appointment = {
      id: randomUUID(),
      customerId,
      serviceId: HAIRCUT_ID,
      staffMemberId: ALEX_ID,
      ...interval('10:00', '10:30'),
      priceMinor: 2000,
      currency: 'GBP',
      durationMinutes: 30,
      status: 'confirmed',
      requestKey: randomUUID(),
      createdAt: NOW,
    };
    await appointments.createAppointment(original);

    await migrate(phaseTwo.db);

    expect(
      await appointments.findAppointmentByRequestKey(original.requestKey),
    ).toEqual(original);
    const baseline = new BaselineRepository(phaseTwo.db);
    expect(await baseline.getManagedAppointment(original.id)).toMatchObject({
      ...original,
      customer: { id: customerId, name: 'Sam Example' },
      staffName: 'Alex',
      serviceName: 'Haircut',
    });
    expect(await baseline.getGuestTokenHash(original.id)).toBeUndefined();
    await expect(
      appointments.createAppointment({
        ...original,
        id: randomUUID(),
        requestKey: randomUUID(),
        ...interval('10:15', '10:45'),
      }),
    ).rejects.toBeInstanceOf(SlotUnavailableError);
    await expect(
      createUseCases(phaseTwo).bookAppointment(bookingAt('2027-03-01T10:30Z')),
    ).resolves.toMatchObject({ startsAt: time('10:30') });
  } finally {
    await phaseTwo.drop();
  }
});

describe('baseline storage on PostgreSQL', () => {
  let database: Awaited<ReturnType<typeof createTestDatabase>>;
  let shop: ReturnType<typeof createUseCases>;
  let baseline: BaselineRepository;
  let transactions: TransactionManagerService;

  beforeAll(async () => {
    database = await createTestDatabase();
    shop = createUseCases(database);
    baseline = new BaselineRepository(database.db);
    transactions = new TransactionManagerService(database.db);
  });

  beforeEach(async () => {
    await database.db.execute(
      sql`truncate ${schema.business}, ${schema.services}, ${schema.staffMembers}, ${schema.customers}, ${schema.scheduleBlocks}, ${schema.guestTokenDrafts} cascade`,
    );
    await seedShop(database);
  });

  afterAll(async () => {
    await database?.drop();
  });

  it('only claims issued guest tokens and rolls back a failed claim before concurrent retries', async () => {
    const managed = manageAppointmentsUseCase(
      baseline,
      new BusinessRepository(database.db),
      new ServicesRepository(database.db),
      new StaffMembersRepository(database.db),
      shop.appointmentsRepository,
      new CustomersRepository(database.db),
      transactions,
      { now: () => NOW },
    );
    const request = {
      ...bookingAt('2027-03-01T10:00Z'),
      mode: 'guest' as const,
    };
    await expect(
      managed.book({ ...request, guestToken: '00'.repeat(32) }),
    ).rejects.toBeInstanceOf(GuestBookingTokenExpiredError);
    const guestToken = await managed.issueGuestToken();
    const hash = createHash('sha256').update(guestToken).digest('hex');
    expect(await database.db.select().from(schema.guestTokenDrafts)).toEqual([
      { hash, expiresAt: new Date(NOW.getTime() + 15 * 60_000) },
    ]);
    await expect(
      managed.book({ ...request, guestToken, startsAt: time('08:15') }),
    ).rejects.toBeInstanceOf(SlotUnavailableError);

    const results = await Promise.all(
      Array.from({ length: 6 }, () => managed.book({ ...request, guestToken })),
    );
    const [saved] = results;
    expect(results).toEqual(Array(6).fill(saved));
    expect(await database.db.select().from(schema.appointments)).toHaveLength(
      1,
    );
    expect(await database.db.select().from(schema.guestTokenDrafts)).toEqual(
      [],
    );
    if (!saved) throw new Error('Booking did not save.');
    expect(await baseline.getGuestTokenHash(saved.id)).toBe(hash);
  });

  it('links account IDs to a single customer and a single staff member independently', async () => {
    const first = await shop.bookAppointment(bookingAt('2027-03-01T10:00Z'));
    const second = await shop.bookAppointment(bookingAt('2027-03-01T11:00Z'));
    const owner = {
      accountId: 'external:owner',
      staffMemberId: ALEX_ID,
      role: 'owner',
    } as const;
    await transactions.startTransaction(
      async (tx) => {
        await baseline.linkCustomerAccount(
          owner.accountId,
          first.customerId,
          tx,
        );
        await baseline.saveStaffAccess(owner, tx);
      },
      undefined,
      'configuration',
    );

    expect(await baseline.getCustomerForAccount(owner.accountId)).toEqual({
      id: first.customerId,
      name: 'Sam Example',
      email: 'sam@example.com',
      phone: null,
    });
    expect(
      await baseline.getCustomerForAccount('sam@example.com'),
    ).toBeUndefined();
    expect(await baseline.getStaffAccess(owner.accountId)).toEqual(owner);
    expect(await baseline.listStaffAccess()).toEqual([owner]);
    await expect(
      transactions.startTransaction((tx) =>
        baseline.linkCustomerAccount('external:other', first.customerId, tx),
      ),
    ).rejects.toMatchObject({
      cause: { constraint: 'customer_account_links_customer_unique' },
    });
    await expect(
      transactions.startTransaction((tx) =>
        baseline.linkCustomerAccount(owner.accountId, second.customerId, tx),
      ),
    ).rejects.toMatchObject({
      cause: { constraint: 'customer_account_links_pkey' },
    });
    await expect(
      transactions.startTransaction(
        (tx) =>
          baseline.saveStaffAccess(
            { ...owner, accountId: 'external:other' },
            tx,
          ),
        undefined,
        'configuration',
      ),
    ).rejects.toMatchObject({
      cause: { constraint: 'staff_access_staff_member_unique' },
    });
    await expect(
      database.db.execute(sql`
      insert into ${schema.staffAccess} (account_id, staff_member_id, role)
      values ('external:badrole', ${BLAKE_ID}, 'admin')
    `),
    ).rejects.toMatchObject({
      cause: { constraint: 'staff_access_role_valid' },
    });
    await transactions.startTransaction(
      (tx) => baseline.deleteStaffAccess(owner.accountId, tx),
      undefined,
      'configuration',
    );
    expect(await baseline.getStaffAccess(owner.accountId)).toBeUndefined();
    expect(await baseline.getCustomerForAccount(owner.accountId)).toMatchObject(
      {
        id: first.customerId,
      },
    );
  });

  it('stores one hash per appointment and rejects reuse for another appointment', async () => {
    const first = await shop.bookAppointment(bookingAt('2027-03-01T10:00Z'));
    const second = await shop.bookAppointment(bookingAt('2027-03-01T11:00Z'));
    const hash = createHash('sha256').update('test-only-token').digest('hex');
    await transactions.startTransaction((tx) =>
      baseline.saveGuestTokenHash(first.id, hash, tx),
    );
    expect(await baseline.getGuestTokenHash(first.id)).toBe(hash);
    await expect(
      transactions.startTransaction((tx) =>
        baseline.saveGuestTokenHash(second.id, hash, tx),
      ),
    ).rejects.toMatchObject({
      cause: { constraint: 'guest_token_hashes_hash_unique' },
    });
    expect(await baseline.getGuestTokenHash(second.id)).toBeUndefined();
  });

  it('reads and updates managed appointments without changing their agreed terms', async () => {
    const first = await shop.bookAppointment(bookingAt('2027-03-01T10:00Z'));
    const second = await shop.bookAppointment(
      bookingAt('2027-03-01T10:00Z', BLAKE_ID),
    );
    await transactions.startTransaction(
      (tx) =>
        baseline.saveService(
          {
            id: HAIRCUT_ID,
            name: 'New Haircut',
            priceMinor: 4000,
            durationMinutes: 60,
            offered: false,
          },
          tx,
        ),
      undefined,
      'configuration',
    );

    expect(await baseline.listCustomerAppointments(first.customerId)).toEqual([
      expect.objectContaining({ ...first, serviceName: 'New Haircut' }),
    ]);
    expect(
      await baseline.listSchedule(interval('10:15', '10:30'), ALEX_ID),
    ).toEqual([expect.objectContaining({ id: first.id })]);
    expect(await baseline.listSchedule(interval('10:30', '11:00'))).toEqual([]);
    await expect(
      transactions.startTransaction((tx) =>
        baseline.updateAppointment(first.id, { staffMemberId: BLAKE_ID }, tx),
      ),
    ).rejects.toMatchObject({ name: 'SlotUnavailableError', reason: 'taken' });

    await transactions.startTransaction(async (tx) => {
      await baseline.updateAppointment(second.id, { status: 'cancelled' }, tx);
      const updated = await baseline.updateAppointment(
        first.id,
        {
          staffMemberId: BLAKE_ID,
        },
        tx,
      );
      expect(updated).toMatchObject({
        ...first,
        staffMemberId: BLAKE_ID,
        staffName: 'Blake',
        serviceName: 'New Haircut',
      });
      expect(await baseline.hasAppointments(tx)).toBe(true);
      expect(await baseline.listConfirmedAppointments(BLAKE_ID, tx)).toEqual([
        { ...first, staffMemberId: BLAKE_ID },
      ]);
    });
  });

  it('combines appointments, closures and time off and excludes only the requested appointment', async () => {
    const appointment = await shop.bookAppointment(
      bookingAt('2027-03-01T10:00Z'),
    );
    const closure = {
      id: randomUUID(),
      staffMemberId: null,
      ...interval('10:30', '11:00'),
    };
    const timeOff = {
      // The exclusion argument must only affect appointments, not blocks.
      id: appointment.id,
      staffMemberId: ALEX_ID,
      ...interval('11:00', '11:30'),
    };
    await transactions.startTransaction(
      async (tx) => {
        await baseline.addScheduleBlock(closure, tx);
        await baseline.addScheduleBlock(timeOff, tx);
      },
      undefined,
      'configuration',
    );

    const range = interval('10:00', '12:00');
    const busy = shop.appointmentsRepository;
    expect(await busy.listBusyIntervals(ALEX_ID, range)).toEqual([
      interval('10:00', '10:30'),
      interval('10:30', '11:00'),
      interval('11:00', '11:30'),
    ]);
    expect(
      await busy.listBusyIntervals(ALEX_ID, range, undefined, appointment.id),
    ).toEqual([interval('10:30', '11:00'), interval('11:00', '11:30')]);
    expect(await busy.listBusyIntervals(BLAKE_ID, range)).toEqual([
      interval('10:30', '11:00'),
    ]);
    expect(
      await busy.listBusyIntervals(ALEX_ID, interval('11:30', '12:00')),
    ).toEqual([]);
    expect(await baseline.listScheduleBlocks()).toEqual([closure, timeOff]);
    await expect(
      transactions.startTransaction(
        (tx) =>
          baseline.addScheduleBlock(
            {
              ...closure,
              id: randomUUID(),
              endsAt: closure.startsAt,
            },
            tx,
          ),
        undefined,
        'configuration',
      ),
    ).rejects.toMatchObject({
      cause: { constraint: 'schedule_blocks_finite_ordered_interval' },
    });
    await transactions.startTransaction(
      (tx) => baseline.deleteScheduleBlock(closure.id, tx),
      undefined,
      'configuration',
    );
    expect(await baseline.listScheduleBlocks()).toEqual([timeOff]);
  });

  it('shares catalog and schedule changes with the original booking repositories', async () => {
    const service = {
      id: randomUUID(),
      name: 'Example Service',
      priceMinor: 1000,
      durationMinutes: 15,
      offered: true,
    };
    const staff = {
      id: ALEX_ID,
      name: 'Alex Example',
      active: true,
      bookable: true,
    };
    const hours = {
      staffMemberId: ALEX_ID,
      weekday: 1,
      startMinute: 600,
      endMinute: 660,
    };
    const business = {
      name: 'Updated Test Shop',
      timeZone: 'Europe/London',
      currency: 'GBP',
      slotIntervalMinutes: 15,
      bookingWindowDays: 30,
    };
    await transactions.startTransaction(
      async (tx) => {
        expect(await baseline.hasAppointments(tx)).toBe(false);
        await baseline.saveBusiness(business, tx);
        await baseline.saveService(service, tx);
        await baseline.saveStaffMember(staff, [service.id], tx);
        await baseline.replaceWorkingHours(staff.id, [hours], tx);
      },
      undefined,
      'configuration',
    );

    expect(await new BusinessRepository(database.db).getBusiness()).toEqual(
      business,
    );
    expect(await baseline.listServices()).toContainEqual(service);
    expect(await baseline.listStaffMembers()).toContainEqual(staff);
    expect(await baseline.listAssignedServices(staff.id)).toEqual([service.id]);
    const staffRepository = new StaffMembersRepository(database.db);
    expect(await staffRepository.listWorkingHours(staff.id)).toEqual([hours]);
    expect(await staffRepository.performsService(staff.id, HAIRCUT_ID)).toBe(
      false,
    );
    await expect(
      shop.bookAppointment({
        ...bookingAt('2027-03-01T10:00Z'),
        serviceId: service.id,
      }),
    ).resolves.toMatchObject({ serviceId: service.id, priceMinor: 1000 });
  });

  function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((settle) => {
      resolve = settle;
    });
    return { promise, resolve };
  }

  async function holdTransaction(
    run: (tx: ITransaction) => Promise<void>,
    mode?: 'configuration',
  ) {
    const ready = deferred<number>();
    const release = deferred<void>();
    const finished = transactions.startTransaction(
      async (tx) => {
        await run(tx);
        const { rows } = await executor(database.db, tx).execute<{
          pid: number;
        }>(sql`select pg_backend_pid() as pid`);
        ready.resolve(rows[0]!.pid);
        await release.promise;
      },
      undefined,
      mode,
    );
    const pid = await Promise.race([
      ready.promise,
      finished.then(() => {
        throw new Error('Transaction unexpectedly finished');
      }),
    ]);
    return {
      pid,
      async finish() {
        release.resolve();
        await finished;
      },
    };
  }

  async function waitForBlocker(pid: number, lockType: string) {
    const deadline = performance.now() + 5_000;
    while (performance.now() < deadline) {
      const { rows } = await database.pool.query<{ blocked: boolean }>(
        `select exists (
           select 1 from pg_locks waiter
           join pg_stat_activity activity using (pid)
           where activity.datname = current_database() and not waiter.granted
             and waiter.locktype = $2 and $1::integer = any(pg_blocking_pids(waiter.pid))
         ) as blocked`,
        [pid, lockType],
      );
      if (rows[0]!.blocked) return;
      await delay(20);
    }
    throw new Error(
      `PostgreSQL did not report a waiter for ${lockType} lock held by ${pid}`,
    );
  }

  it('makes a legacy booking wait for configuration and then see the committed closure', async () => {
    const holder = await holdTransaction(
      (tx) =>
        baseline.addScheduleBlock(
          {
            id: randomUUID(),
            staffMemberId: null,
            ...interval('10:00', '10:30'),
          },
          tx,
        ),
      'configuration',
    );
    const booking = Promise.allSettled([
      shop.bookAppointment(bookingAt('2027-03-01T10:00Z')),
    ]);
    try {
      await waitForBlocker(holder.pid, 'advisory');
    } finally {
      await holder.finish();
      await booking;
    }
    expect(await booking).toEqual([
      {
        status: 'rejected',
        reason: expect.objectContaining({
          name: 'SlotUnavailableError',
          reason: 'taken',
        }),
      },
    ]);
  });

  it('allows ordinary transactions to overlap but makes configuration wait for a booking to commit', async () => {
    const holder = await holdTransaction(async (tx) => {
      const customer = await new CustomersRepository(
        database.db,
      ).createCustomer(
        {
          id: randomUUID(),
          name: 'Sam Example',
          phone: '555-0100',
          email: null,
        },
        tx,
      );
      await shop.appointmentsRepository.createAppointment(
        {
          id: randomUUID(),
          customerId: customer.id,
          serviceId: HAIRCUT_ID,
          staffMemberId: ALEX_ID,
          ...interval('10:00', '10:30'),
          priceMinor: 2000,
          currency: 'GBP',
          durationMinutes: 30,
          status: 'confirmed',
          requestKey: randomUUID(),
          createdAt: NOW,
        },
        tx,
      );
    });
    const anotherBooking = shop.bookAppointment(bookingAt('2027-03-01T11:00Z'));
    const anotherOutcome = Promise.allSettled([anotherBooking]);
    let configuration:
      Promise<PromiseSettledResult<Appointment[]>[]> | undefined;
    try {
      // A shared request must finish before the first transaction is released.
      await expect(
        Promise.race([
          anotherBooking,
          delay(3000, undefined, { ref: false }).then(() => {
            throw new Error('An ordinary transaction blocked another');
          }),
        ]),
      ).resolves.toMatchObject({ startsAt: time('11:00') });
      configuration = Promise.allSettled([
        transactions.startTransaction(
          (tx) => baseline.listConfirmedAppointments(null, tx),
          undefined,
          'configuration',
        ),
      ]);
      await waitForBlocker(holder.pid, 'advisory');
    } finally {
      await holder.finish();
      await configuration;
      await anotherOutcome;
    }
    expect(await configuration).toEqual([
      {
        status: 'fulfilled',
        value: [
          expect.objectContaining({ startsAt: time('10:00') }),
          expect.objectContaining({ startsAt: time('11:00') }),
        ],
      },
    ]);
  });

  it('serializes requests for one account without blocking a different account', async () => {
    const accountId = 'external:customer';
    const holder = await holdTransaction((tx) =>
      baseline.lockCustomerAccount(accountId, tx),
    );
    const waiting = Promise.allSettled([
      transactions.startTransaction((tx) =>
        baseline.lockCustomerAccount(accountId, tx),
      ),
    ]);
    const other = transactions.startTransaction((tx) =>
      baseline.lockCustomerAccount('external:other', tx),
    );
    const otherOutcome = Promise.allSettled([other]);
    try {
      await waitForBlocker(holder.pid, 'advisory');
      await expect(
        Promise.race([
          other,
          delay(3000, undefined, { ref: false }).then(() => {
            throw new Error('A different account could not acquire its lock');
          }),
        ]),
      ).resolves.toBeUndefined();
    } finally {
      await holder.finish();
      await waiting;
      await otherOutcome;
    }
    expect(await waiting).toEqual([{ status: 'fulfilled', value: undefined }]);
  });

  it('locks only the appointment row and serializes managed edits', async () => {
    const appointment = await shop.bookAppointment(
      bookingAt('2027-03-01T10:00Z'),
    );
    const holder = await holdTransaction(async (tx) => {
      await baseline.getManagedAppointment(appointment.id, tx, true);
    });
    const waiting = Promise.allSettled([
      transactions.startTransaction((tx) =>
        baseline.getManagedAppointment(appointment.id, tx, true),
      ),
    ]);
    try {
      await waitForBlocker(holder.pid, 'transactionid');
      for (const [table, id] of [
        [schema.customers, appointment.customerId],
        [schema.services, appointment.serviceId],
        [schema.staffMembers, appointment.staffMemberId],
      ] as const) {
        const rows = await database.db
          .select({ id: table.id })
          .from(table)
          .where(eq(table.id, id))
          .for('update', { noWait: true });
        expect(rows).toEqual([{ id }]);
      }
    } finally {
      await holder.finish();
      await waiting;
    }
    expect(await waiting).toEqual([
      {
        status: 'fulfilled',
        value: expect.objectContaining({ id: appointment.id }),
      },
    ]);
  });

  it('saves a guest appointment only when its private link is presented', async () => {
    const managed = manageAppointmentsUseCase(
      baseline,
      new BusinessRepository(database.db),
      new ServicesRepository(database.db),
      new StaffMembersRepository(database.db),
      shop.appointmentsRepository,
      new CustomersRepository(database.db),
      transactions,
      { now: () => NOW },
    );
    async function bookGuest(
      startsAt: string,
      contact: { name: string; email?: string; phone?: string },
    ) {
      const guestToken = await managed.issueGuestToken();
      const appointment = await managed.book({
        ...bookingAt(startsAt),
        mode: 'guest',
        guestToken,
        customer: contact,
      });
      return { guestToken, appointment };
    }

    const email = await bookGuest('2027-03-01T10:00Z', {
      name: 'Email Example',
      email: 'email@example.com',
    });
    const phone = await bookGuest('2027-03-01T11:00Z', {
      name: 'Phone Example',
      phone: '5550100',
    });
    const both = await bookGuest('2027-03-01T12:00Z', {
      name: 'Both Example',
      email: 'both@example.com',
      phone: '5550101',
    });
    const phoneOnly = await bookGuest('2027-03-01T13:00Z', {
      name: 'Riley Example',
      phone: '5550102',
    });

    await expect(
      managed.claimGuestAppointment({
        accountId: 'external:claimer',
        id: email.appointment.id,
        guestToken: 'ab'.repeat(32),
      }),
    ).rejects.toBeInstanceOf(AccessDeniedError);
    expect(
      await baseline.getCustomerForAccount('external:claimer'),
    ).toBeUndefined();

    const claimed = await managed.claimGuestAppointment({
      accountId: 'external:claimer',
      id: email.appointment.id,
      guestToken: email.guestToken,
    });
    expect(claimed).toMatchObject({
      id: email.appointment.id,
      customerId: email.appointment.customerId,
      priceMinor: email.appointment.priceMinor,
      durationMinutes: email.appointment.durationMinutes,
      status: 'confirmed',
      startsAt: email.appointment.startsAt,
      customer: email.appointment.customer,
    });
    const repeated = await Promise.all([
      managed.claimGuestAppointment({
        accountId: 'external:claimer',
        id: email.appointment.id,
        guestToken: email.guestToken,
      }),
      managed.claimGuestAppointment({
        accountId: 'external:claimer',
        id: email.appointment.id,
        guestToken: email.guestToken,
      }),
    ]);
    expect(repeated.map((appointment) => appointment.customerId)).toEqual([
      email.appointment.customerId,
      email.appointment.customerId,
    ]);

    const raceToken = await managed.issueGuestToken();
    const raceVisit = await managed.book({
      ...bookingAt('2027-03-01T16:00Z'),
      mode: 'guest',
      guestToken: raceToken,
      customer: { name: 'Race Example', email: 'race@example.com' },
    });
    const race = await Promise.allSettled([
      managed.claimGuestAppointment({
        accountId: 'external:race-a',
        id: raceVisit.id,
        guestToken: raceToken,
      }),
      managed.claimGuestAppointment({
        accountId: 'external:race-b',
        id: raceVisit.id,
        guestToken: raceToken,
      }),
    ]);
    const won = race.filter((result) => result.status === 'fulfilled');
    const lost = race.filter((result) => result.status === 'rejected');
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    expect(lost[0]?.reason).toBeInstanceOf(AccessDeniedError);

    await expect(
      managed.claimGuestAppointment({
        accountId: 'external:other',
        id: email.appointment.id,
        guestToken: email.guestToken,
      }),
    ).rejects.toBeInstanceOf(AccessDeniedError);
    const otherVisit = await managed.book({
      ...bookingAt('2027-03-01T14:00Z'),
      mode: 'customer',
      accountId: 'external:other',
      customer: { name: 'Other Example', email: 'email@example.com' },
    });
    expect(await managed.listMine('external:other')).toEqual([otherVisit]);
    expect(otherVisit.customerId).not.toBe(email.appointment.customerId);

    const moved = await managed.claimGuestAppointment({
      accountId: 'external:claimer',
      id: phone.appointment.id,
      guestToken: phone.guestToken,
    });
    expect(moved).toMatchObject({
      id: phone.appointment.id,
      customerId: email.appointment.customerId,
      priceMinor: phone.appointment.priceMinor,
      durationMinutes: phone.appointment.durationMinutes,
      status: 'confirmed',
      startsAt: phone.appointment.startsAt,
      endsAt: phone.appointment.endsAt,
      serviceId: phone.appointment.serviceId,
      staffMemberId: phone.appointment.staffMemberId,
    });
    expect(moved.customer).toEqual(email.appointment.customer);
    const [storedPhone] = await database.db
      .select()
      .from(schema.appointments)
      .where(eq(schema.appointments.id, phone.appointment.id));
    expect(storedPhone).toMatchObject({
      customerId: email.appointment.customerId,
      priceMinor: phone.appointment.priceMinor,
      durationMinutes: phone.appointment.durationMinutes,
      status: 'confirmed',
    });
    expect(await baseline.getGuestTokenHash(phone.appointment.id)).toBe(
      createHash('sha256').update(phone.guestToken).digest('hex'),
    );
    expect(
      await database.db
        .select()
        .from(schema.customers)
        .where(eq(schema.customers.id, phone.appointment.customerId)),
    ).toEqual([]);
    expect(await baseline.getCustomerForAccount('external:claimer')).toEqual(
      email.appointment.customer,
    );

    const claimedBoth = await managed.claimGuestAppointment({
      accountId: 'external:both',
      id: both.appointment.id,
      guestToken: both.guestToken,
    });
    expect(claimedBoth.customer).toEqual(both.appointment.customer);
    expect(claimedBoth.customer).toMatchObject({
      name: 'Both Example',
      email: 'both@example.com',
      phone: '5550101',
    });

    const claimedPhone = await managed.claimGuestAppointment({
      accountId: 'external:phone',
      id: phoneOnly.appointment.id,
      guestToken: phoneOnly.guestToken,
    });
    expect(claimedPhone.customer).toMatchObject({
      name: 'Riley Example',
      email: null,
      phone: '5550102',
    });
    expect(claimedPhone).toMatchObject({
      priceMinor: phoneOnly.appointment.priceMinor,
      durationMinutes: phoneOnly.appointment.durationMinutes,
      status: 'confirmed',
    });

    expect(
      (await managed.listMine('external:claimer')).map(({ id }) => id),
    ).toEqual([email.appointment.id, phone.appointment.id]);
    expect(
      await managed.get({
        id: email.appointment.id,
        access: { kind: 'guest', token: email.guestToken },
      }),
    ).toMatchObject({
      id: email.appointment.id,
      status: 'confirmed',
      priceMinor: email.appointment.priceMinor,
    });
  });

  it('inherits configuration mode in savepoints and refuses a shared-lock upgrade', async () => {
    await transactions.startTransaction(async (parent) => {
      await expect(
        transactions.startTransaction(
          async () => {
            throw new Error('Unexpected upgrade');
          },
          parent,
          'configuration',
        ),
      ).rejects.toThrow('Cannot start a configuration savepoint');
    });
    await transactions.startTransaction(
      async (parent) => {
        await transactions.startTransaction(async (nested) => {
          await expect(
            transactions.startTransaction(
              (tx) => baseline.listConfirmedAppointments(null, tx),
              nested,
              'configuration',
            ),
          ).resolves.toEqual([]);
        }, parent);
      },
      undefined,
      'configuration',
    );
  });
});
