import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import {
  createPostgresStore,
  createPostgresUnitOfWork,
  ExplicitEntitlementVerification,
  FixedClock,
  LocalIdentity,
  migrate,
  NoopGuestDelivery,
  openTestSchema,
  testDatabaseUrl,
} from "@barber-shop/adapters";
import { createApplicationBoundary, ValidationError, type OperationalStore } from "@barber-shop/core";

const databaseUrl = testDatabaseUrl();
const skip = !databaseUrl;
const opened = databaseUrl ? await openTestSchema(databaseUrl) : undefined;

after(async () => {
  await opened?.close();
});

async function counts(pool: NonNullable<typeof opened>["pool"]) {
  const result = await pool.query<{ appointments: number; occupancy: number; customers: number; orphans: number }>(
    `SELECT
       (SELECT count(*)::int FROM appointments) AS appointments,
       (SELECT count(*)::int FROM appointment_occupancy) AS occupancy,
       (SELECT count(*)::int FROM customers) AS customers,
       (SELECT count(*)::int FROM appointments a
         LEFT JOIN appointment_occupancy o ON o.appointment_id = a.id
         WHERE a.status = 'confirmed' AND o.appointment_id IS NULL) AS orphans`,
  );
  return result.rows[0];
}

test("a lost booking and a failed amendment leave the previous rows, and one overlapping commit wins", { skip }, async () => {
  assert.ok(opened);
  await migrate(opened.pool);
  const clock = new FixedClock(new Date("2026-12-08T12:00:00.000Z"));
  let failNextOccupancy = false;
  const inner = createPostgresStore(opened.pool);
  const store: OperationalStore = {
    ...inner,
    async insertOccupancy(row) {
      if (failNextOccupancy) {
        failNextOccupancy = false;
        throw new Error("injected occupancy failure");
      }
      await inner.insertOccupancy(row);
    },
  };
  const app = createApplicationBoundary({
    clock,
    identity: new LocalIdentity(opened.pool),
    entitlement: new ExplicitEntitlementVerification(),
    guestDelivery: new NoopGuestDelivery(),
    unitOfWork: createPostgresUnitOfWork(opened.pool),
    store,
  });

  const actorIdentityId = await app.ports.identity.register({
    login: `owner-${randomUUID()}@example.test`,
    password: "example-owner-pass",
  });
  const { businessId } = await app.initializeBusiness({
    actorIdentityId,
    name: "Consistency Cuts",
    timeZone: "America/New_York",
    currency: "USD",
    slotIntervalMinutes: 15,
    bookingHorizonDays: 60,
  });
  const { workerId } = await app.addWorker({ actorIdentityId, businessId, displayName: "Alex" });
  const { serviceId } = await app.addService({
    actorIdentityId,
    businessId,
    name: "Cut",
    price: "25",
    durationSeconds: 1800,
  });
  await app.assignWorkerService({ actorIdentityId, businessId, workerId, serviceId });
  await app.setWeeklyHours({
    actorIdentityId,
    businessId,
    workerId,
    weekday: 1,
    startLocal: "09:00",
    endLocal: "17:00",
  });
  const listed = await app.listAvailability({ businessId, workerId, serviceIds: [serviceId], localDate: "2026-12-14" });
  const start = listed.starts[0];
  const moved = listed.starts[4];
  const contested = listed.starts[8];
  assert.ok(start);
  assert.ok(moved);
  assert.ok(contested);

  const booked = await app.book({
    actorIdentityId,
    businessId,
    workerId,
    serviceIds: [serviceId],
    start,
    customerName: "Casey Client",
    customerContact: "casey@example.test",
    idempotencyKey: "keep",
  });
  const beforeLoss = await counts(opened.pool);
  await assert.rejects(
    () =>
      app.book({
        actorIdentityId,
        businessId,
        workerId,
        serviceIds: [serviceId],
        start,
        customerName: "Other Client",
        customerContact: "other@example.test",
        idempotencyKey: "lose",
      }),
    ValidationError,
  );
  assert.deepEqual(await counts(opened.pool), beforeLoss);

  const revision = await opened.pool.query<{ id: string; start: Date }>(
    `SELECT a.current_revision_id AS id, lower(o.slot) AS start
     FROM appointments a JOIN appointment_occupancy o ON o.appointment_id = a.id
     WHERE a.id = $1`,
    [booked.appointmentId],
  );
  const revisionId = String(revision.rows[0]?.id);
  const reservedStart = new Date(revision.rows[0]?.start ?? 0).toISOString();
  failNextOccupancy = true;
  await assert.rejects(
    () =>
      app.amend({
        actorIdentityId,
        businessId,
        appointmentId: booked.appointmentId,
        expectedRevisionId: revisionId,
        workerId,
        serviceIds: [serviceId],
        start: moved,
        accepted: true,
        idempotencyKey: "amend-fails-after-write",
      }),
    (error: unknown) => error instanceof Error && error.message === "injected occupancy failure",
  );
  const afterAmend = await opened.pool.query<{ id: string; revisions: number; start: Date }>(
    `SELECT a.current_revision_id AS id,
            (SELECT count(*)::int FROM appointment_revisions r WHERE r.appointment_id = a.id) AS revisions,
            lower(o.slot) AS start
     FROM appointments a JOIN appointment_occupancy o ON o.appointment_id = a.id
     WHERE a.id = $1`,
    [booked.appointmentId],
  );
  assert.equal(String(afterAmend.rows[0]?.id), revisionId);
  assert.equal(afterAmend.rows[0]?.revisions, 1);
  assert.equal(new Date(afterAmend.rows[0]?.start ?? 0).toISOString(), reservedStart);
  assert.deepEqual(await counts(opened.pool), beforeLoss);

  const raced = await Promise.allSettled([
    app.book({
      actorIdentityId,
      businessId,
      workerId,
      serviceIds: [serviceId],
      start: contested,
      customerName: "Ari Client",
      customerContact: "ari@example.test",
      idempotencyKey: "race-a",
    }),
    app.book({
      actorIdentityId,
      businessId,
      workerId,
      serviceIds: [serviceId],
      start: contested,
      customerName: "Blair Client",
      customerContact: "blair@example.test",
      idempotencyKey: "race-b",
    }),
  ]);
  const won = raced.filter((result) => result.status === "fulfilled");
  assert.equal(won.length, 1);
  assert.equal(raced.filter((result) => result.status === "rejected").length, 1);
  const afterRace = await counts(opened.pool);
  assert.equal(afterRace?.appointments, (beforeLoss?.appointments ?? 0) + 1);
  assert.equal(afterRace?.occupancy, (beforeLoss?.occupancy ?? 0) + 1);
  assert.equal(afterRace?.customers, (beforeLoss?.customers ?? 0) + 1);
  assert.equal(afterRace?.orphans, 0);
});
