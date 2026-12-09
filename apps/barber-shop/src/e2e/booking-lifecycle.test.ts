import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { FixedClock, migrate, openTestSchema, testDatabaseUrl } from "@barber-shop/adapters";
import { ValidationError } from "@barber-shop/core";
import { createBarberShopRuntime } from "../index.js";

const databaseUrl = testDatabaseUrl();
const skip = !databaseUrl;
const now = new Date("2026-12-08T12:00:00.000Z");
const opened = databaseUrl ? await openTestSchema(databaseUrl) : undefined;
const runtime = databaseUrl && opened ? createBarberShopRuntime(databaseUrl, { pool: opened.pool, clock: new FixedClock(now) }) : undefined;

after(async () => {
  await opened?.close();
});

function amount(value: unknown): string {
  return String(value).replace(/\.0+$/, "");
}

test("sequential booking, amendment, cancellation, walk-in and linked customers persist", { skip }, async () => {
  assert.ok(runtime);
  await migrate(runtime.pool);
  const app = runtime.app;

  const actorIdentityId = await app.ports.identity.register({
    login: `owner-${randomUUID()}@example.test`,
    password: "example-owner-pass",
  });
  const { businessId } = await app.initializeBusiness({
    actorIdentityId,
    name: "Lifecycle Cuts",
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
  const extra = await app.addService({
    actorIdentityId,
    businessId,
    name: "Beard",
    price: "10",
    durationSeconds: 900,
  });
  await app.assignWorkerService({ actorIdentityId, businessId, workerId, serviceId });
  await app.assignWorkerService({ actorIdentityId, businessId, workerId, serviceId: extra.serviceId });
  await app.setWeeklyHours({
    actorIdentityId,
    businessId,
    workerId,
    weekday: 1,
    startLocal: "09:00",
    endLocal: "17:00",
  });
  await app.setWeeklyHours({
    actorIdentityId,
    businessId,
    workerId,
    weekday: 2,
    startLocal: "07:00",
    endLocal: "17:00",
  });

  const listed = await app.listAvailability({
    businessId,
    workerId,
    serviceIds: [serviceId, extra.serviceId],
    localDate: "2026-12-14",
  });
  const start = listed.starts[0];
  const taken = listed.starts.find((slot) => start && slot.getTime() === start.getTime() + 2 * 60 * 60 * 1000);
  const moved = listed.starts.find((slot) => start && slot.getTime() === start.getTime() + 3 * 60 * 60 * 1000);
  assert.ok(start);
  assert.ok(taken);
  assert.ok(moved);

  const quoted = await app.quote({ businessId, workerId, serviceIds: [serviceId, extra.serviceId], start });
  assert.equal(amount(quoted.items[0]?.price), "25");
  await app.updateService({
    actorIdentityId,
    businessId,
    serviceId,
    name: "Cut",
    price: "40",
    durationSeconds: 1800,
    active: true,
  });
  const booked = await app.book({
    actorIdentityId,
    businessId,
    workerId,
    serviceIds: [serviceId, extra.serviceId],
    start,
    customerName: "Casey Client",
    customerContact: "casey@example.test",
    idempotencyKey: "life-book",
    channel: "phone",
  });
  const prices = await runtime.pool.query<{ agreed_price: string; position: number }>(
    `SELECT agreed_price::text, position
     FROM appointment_services s
     JOIN appointments a ON a.current_revision_id = s.revision_id
     WHERE a.id = $1 ORDER BY position`,
    [booked.appointmentId],
  );
  assert.deepEqual(prices.rows.map((row) => amount(row.agreed_price)), ["40", "10"]);
  const channel = await runtime.pool.query<{ channel: string }>("SELECT channel FROM appointments WHERE id = $1", [
    booked.appointmentId,
  ]);
  assert.equal(channel.rows[0]?.channel, "phone");

  const other = await app.book({
    actorIdentityId,
    businessId,
    workerId,
    serviceIds: [serviceId],
    start: taken,
    customerName: "Riley Client",
    customerContact: "riley@example.test",
    idempotencyKey: "life-other",
  });
  const originalRevision = await runtime.pool.query<{ id: string }>(
    "SELECT current_revision_id AS id FROM appointments WHERE id = $1",
    [booked.appointmentId],
  );
  const expectedRevisionId = String(originalRevision.rows[0]?.id);
  await assert.rejects(
    () =>
      app.amend({
        actorIdentityId,
        businessId,
        appointmentId: booked.appointmentId,
        expectedRevisionId,
        workerId,
        serviceIds: [serviceId, extra.serviceId],
        start: taken,
        accepted: true,
        idempotencyKey: "life-conflict",
      }),
    ValidationError,
  );
  const unchanged = await runtime.pool.query("SELECT current_revision_id FROM appointments WHERE id = $1", [booked.appointmentId]);
  assert.equal(unchanged.rows[0]?.["current_revision_id"], expectedRevisionId);

  const { workerId: replacementId } = await app.addWorker({ actorIdentityId, businessId, displayName: "Blake" });
  await app.setWeeklyHours({
    actorIdentityId,
    businessId,
    workerId: replacementId,
    weekday: 1,
    startLocal: "09:00",
    endLocal: "17:00",
  });
  await app.assignWorkerService({
    actorIdentityId,
    businessId,
    workerId: replacementId,
    serviceId,
    priceOverride: "15",
  });
  await app.assignWorkerService({ actorIdentityId, businessId, workerId: replacementId, serviceId: extra.serviceId });
  const amended = await app.amend({
    actorIdentityId,
    businessId,
    appointmentId: booked.appointmentId,
    expectedRevisionId,
    workerId: replacementId,
    serviceIds: [serviceId],
    start: moved,
    accepted: true,
    idempotencyKey: "life-amend",
  });
  const revisions = await runtime.pool.query<{ n: number }>(
    "SELECT count(*)::int AS n FROM appointment_revisions WHERE appointment_id = $1",
    [booked.appointmentId],
  );
  assert.equal(revisions.rows[0]?.n, 2);
  const requoted = await runtime.pool.query<{ agreed_price: string; worker_id: string }>(
    `SELECT s.agreed_price::text, r.worker_id
     FROM appointment_revisions r
     JOIN appointment_services s ON s.revision_id = r.id
     WHERE r.id = $1`,
    [amended.revisionId],
  );
  assert.equal(amount(requoted.rows[0]?.agreed_price), "15");
  assert.equal(requoted.rows[0]?.worker_id, replacementId);
  const prior = await runtime.pool.query("SELECT count(*)::int AS n FROM appointment_services WHERE revision_id = $1", [
    expectedRevisionId,
  ]);
  assert.equal(prior.rows[0]?.["n"], 2);

  const raced = await Promise.allSettled([
    app.amend({
      actorIdentityId,
      businessId,
      appointmentId: other.appointmentId,
      expectedRevisionId: String(
        (await runtime.pool.query("SELECT current_revision_id AS id FROM appointments WHERE id = $1", [other.appointmentId])).rows[0]?.["id"],
      ),
      workerId,
      serviceIds: [serviceId],
      start: listed.starts[20]!,
      accepted: true,
      idempotencyKey: "life-race-amend",
    }),
    app.cancel({
      actorIdentityId,
      businessId,
      appointmentId: other.appointmentId,
      idempotencyKey: "life-race-cancel",
    }),
  ]);
  const cancelResult = raced[1];
  assert.equal(cancelResult?.status, "fulfilled");
  const afterRace = await runtime.pool.query<{ status: string }>("SELECT status FROM appointments WHERE id = $1", [other.appointmentId]);
  assert.equal(afterRace.rows[0]?.status, "cancelled");
  const released = await runtime.pool.query("SELECT count(*)::int AS n FROM appointment_occupancy WHERE appointment_id = $1", [
    other.appointmentId,
  ]);
  assert.equal(released.rows[0]?.["n"], 0);
  await app.cancel({ actorIdentityId, businessId, appointmentId: other.appointmentId, idempotencyKey: "life-race-cancel-again" });
  assert.equal(
    (await runtime.pool.query<{ n: number }>("SELECT count(*)::int AS n FROM appointment_revisions WHERE appointment_id = $1", [other.appointmentId]))
      .rows[0]?.n,
    raced[0]?.status === "fulfilled" ? 2 : 1,
  );

  const walked = await app.book({
    actorIdentityId,
    businessId,
    workerId,
    serviceIds: [serviceId],
    start: new Date("2026-12-07T15:00:00.000Z"),
    customerName: "Walk In",
    customerContact: "walk@example.test",
    idempotencyKey: "life-walk",
    channel: "walk_in",
    immediate: true,
  });
  const walkRow = await runtime.pool.query<{ channel: string; scheduled_start: Date }>(
    `SELECT a.channel, r.scheduled_start
     FROM appointments a JOIN appointment_revisions r ON r.id = a.current_revision_id
     WHERE a.id = $1`,
    [walked.appointmentId],
  );
  assert.equal(walkRow.rows[0]?.channel, "walk_in");
  assert.equal(new Date(walkRow.rows[0]?.scheduled_start ?? 0).toISOString(), now.toISOString());

  const customer = await app.registerAccount({ login: `casey-${randomUUID()}@example.test`, password: "example-owner-pass" });
  const linked = await app.book({
    actorIdentityId: customer.userIdentityId,
    businessId,
    workerId,
    serviceIds: [serviceId],
    start: listed.starts[8],
    customerName: "Casey Client",
    customerContact: "casey@example.test",
    idempotencyKey: "life-linked",
  });
  const links = await runtime.pool.query<{ customer_id: string; user_identity_id: string | null }>(
    `SELECT a.customer_id, c.user_identity_id
     FROM appointments a JOIN customers c ON c.id = a.customer_id
     WHERE a.id = ANY($1::uuid[])`,
    [[booked.appointmentId, linked.appointmentId]],
  );
  const guestLink = links.rows.find((row) => row.customer_id !== undefined && links.rows.some((otherRow) => otherRow.customer_id !== row.customer_id));
  assert.equal(links.rows.length, 2);
  assert.equal(new Set(links.rows.map((row) => row.customer_id)).size, 2);
  assert.equal(links.rows.filter((row) => row.user_identity_id === customer.userIdentityId).length, 1);
  assert.ok(guestLink);
});