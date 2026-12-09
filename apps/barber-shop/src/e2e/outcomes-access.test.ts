import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { FixedClock, hashGuestSecret, migrate, openTestSchema, testDatabaseUrl } from "@barber-shop/adapters";
import { createApplicationBoundary, DenialError, ValidationError } from "@barber-shop/core";
import { createBarberShopRuntime } from "../index.js";

const databaseUrl = testDatabaseUrl();
const skip = !databaseUrl;
const now = new Date("2026-12-08T12:00:00.000Z");
const clock = new FixedClock(now);
const opened = databaseUrl ? await openTestSchema(databaseUrl) : undefined;
const runtime = databaseUrl && opened ? createBarberShopRuntime(databaseUrl, { pool: opened.pool, clock }) : undefined;

after(async () => {
  await opened?.close();
});

test("outcomes, guest access, customer management and linking persist", { skip }, async (t) => {
  assert.ok(runtime);
  await migrate(runtime.pool);
  const app = runtime.app;
  clock.set(now);

  const actorIdentityId = await app.ports.identity.register({
    login: `owner-${randomUUID()}@example.test`,
    password: "example-owner-pass",
  });
  const { businessId } = await app.initializeBusiness({
    actorIdentityId,
    name: "Outcome Cuts",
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
  const early = listed.starts[0];
  const later = listed.starts[4];
  assert.ok(early);
  assert.ok(later);

  const first = await app.book({
    actorIdentityId,
    businessId,
    workerId,
    serviceIds: [serviceId],
    start: later,
    customerName: "Casey Client",
    customerContact: "casey@example.test",
    idempotencyKey: "outcome-later",
  });
  const second = await app.book({
    actorIdentityId,
    businessId,
    workerId,
    serviceIds: [serviceId],
    start: early,
    customerName: "Early Client",
    customerContact: "early@example.test",
    idempotencyKey: "outcome-early",
  });
  const secret = second.guestSecret ?? "";
  const stored = await runtime.pool.query<{ secret_hash: string }>(
    "SELECT secret_hash FROM appointment_access WHERE appointment_id = $1 AND revoked_at IS NULL",
    [second.appointmentId],
  );
  assert.equal(stored.rows.length, 1);
  assert.equal(stored.rows[0]?.secret_hash, hashGuestSecret(secret));
  assert.notEqual(stored.rows[0]?.secret_hash, secret);

  const day = await app.listAppointments({
    actorIdentityId,
    businessId,
    fromLocalDate: "2026-12-14",
    toLocalDate: "2026-12-14",
  });
  assert.deepEqual(day.map((row) => row.appointmentId), [second.appointmentId, first.appointmentId]);
  const before = await runtime.pool.query<{ start: Date; end: Date }>(
    "SELECT lower(slot) AS start, upper(slot) AS end FROM appointment_occupancy WHERE appointment_id = $1",
    [second.appointmentId],
  );
  const viewed = await app.retrieveGuestAppointment({ secret });
  assert.equal(viewed.appointmentId, second.appointmentId);
  assert.deepEqual(viewed.actions, ["amend", "cancel"]);
  const afterView = await runtime.pool.query<{ start: Date; end: Date }>(
    "SELECT lower(slot) AS start, upper(slot) AS end FROM appointment_occupancy WHERE appointment_id = $1",
    [second.appointmentId],
  );
  assert.equal(afterView.rows[0]?.start.toISOString(), before.rows[0]?.start.toISOString());
  assert.equal(afterView.rows[0]?.end.toISOString(), before.rows[0]?.end.toISOString());

  await assert.rejects(
    () =>
      app.recordOutcome({
        actorIdentityId,
        businessId,
        appointmentId: second.appointmentId,
        outcome: "completed",
        idempotencyKey: "too-soon",
      }),
    (error: unknown) => error instanceof ValidationError && error.message === "appointment has not started",
  );
  clock.set(early);
  await app.recordOutcome({
    actorIdentityId,
    businessId,
    appointmentId: second.appointmentId,
    outcome: "no_show",
    idempotencyKey: "missed",
  });
  const status = await runtime.pool.query<{ status: string }>("SELECT status FROM appointments WHERE id = $1", [
    second.appointmentId,
  ]);
  assert.equal(status.rows[0]?.status, "no_show");
  const kept = await runtime.pool.query<{ start: Date; end: Date }>(
    "SELECT lower(slot) AS start, upper(slot) AS end FROM appointment_occupancy WHERE appointment_id = $1",
    [second.appointmentId],
  );
  assert.equal(kept.rows[0]?.start.toISOString(), before.rows[0]?.start.toISOString());
  assert.equal(kept.rows[0]?.end.toISOString(), before.rows[0]?.end.toISOString());
  const revision = await app.ports.store.getAppointment(second.appointmentId);
  await assert.rejects(
    () =>
      app.amend({
        actorIdentityId,
        businessId,
        appointmentId: second.appointmentId,
        expectedRevisionId: revision?.currentRevisionId ?? "",
        workerId,
        serviceIds: [serviceId],
        start: listed.starts[8]!,
        accepted: true,
        idempotencyKey: "reopen",
      }),
    (error: unknown) => error instanceof ValidationError && error.message === "appointment is not confirmed",
  );

  const customerId = revision?.customerId ?? "";
  const found = await app.searchCustomers({ actorIdentityId, businessId, query: "early@" });
  assert.equal(found[0]?.id, customerId);
  await app.correctCustomer({
    actorIdentityId,
    businessId,
    customerId,
    name: "Early Client",
    contact: "updated@example.test",
  });
  assert.equal((await app.retrieveGuestAppointment({ secret })).customerContact, "updated@example.test");
  await app.revokeGuestAccess({ actorIdentityId, businessId, appointmentId: second.appointmentId });
  await assert.rejects(() => app.retrieveGuestAppointment({ secret }), DenialError);
  const replaced = await app.recoverGuestAccess({
    actorIdentityId,
    businessId,
    appointmentId: second.appointmentId,
    proofAccepted: true,
  });
  assert.equal((await app.retrieveGuestAppointment({ secret: replaced.secret })).appointmentId, second.appointmentId);
  const still = await runtime.pool.query("SELECT 1 FROM appointment_occupancy WHERE appointment_id = $1", [second.appointmentId]);
  assert.equal(still.rowCount, 1);

  await t.test("substituted verification and delivery ports respect access checks and rollback", async () => {
    let verificationCalls = 0;
    let deliveryCalls = 0;
    let verified = false;
    const deliveryFailure = new Error("synthetic delivery failure");
    const substituted = createApplicationBoundary({
      ...app.ports,
      entitlement: {
        async verify() {
          verificationCalls++;
          return { verified };
        },
      },
      guestDelivery: {
        async deliver() {
          deliveryCalls++;
          throw deliveryFailure;
        },
      },
    });
    const recovery = { actorIdentityId, businessId, appointmentId: second.appointmentId, proofAccepted: true };

    await assert.rejects(() => substituted.recoverGuestAccess({ ...recovery, actorIdentityId: randomUUID() }), DenialError);
    assert.equal(verificationCalls, 0);
    await assert.rejects(() => substituted.recoverGuestAccess(recovery), /entitlement was not verified/);
    assert.equal(verificationCalls, 1);
    assert.equal(deliveryCalls, 0);

    verified = true;
    await assert.rejects(() => substituted.recoverGuestAccess(recovery), (error) => error === deliveryFailure);
    assert.equal(verificationCalls, 2);
    assert.equal(deliveryCalls, 1);
    assert.equal((await app.retrieveGuestAppointment({ secret: replaced.secret })).appointmentId, second.appointmentId);
    const active = await runtime.pool.query<{ secret_hash: string }>(
      "SELECT secret_hash FROM appointment_access WHERE appointment_id = $1 AND revoked_at IS NULL",
      [second.appointmentId],
    );
    assert.deepEqual(active.rows, [{ secret_hash: hashGuestSecret(replaced.secret) }]);
  });

  const claimant = await app.ports.identity.register({
    login: `claim-${randomUUID()}@example.test`,
    password: "example-owner-pass",
  });
  const rival = await app.ports.identity.register({
    login: `rival-${randomUUID()}@example.test`,
    password: "example-owner-pass",
  });
  await app.linkGuestCustomer({
    actorIdentityId: claimant,
    businessId,
    customerId,
    proofAccepted: true,
  });
  const linked = await runtime.pool.query<{ user_identity_id: string }>(
    "SELECT user_identity_id FROM customers WHERE id = $1",
    [customerId],
  );
  assert.equal(linked.rows[0]?.user_identity_id, claimant);
  await assert.rejects(
    () =>
      app.linkGuestCustomer({
        actorIdentityId: rival,
        businessId,
        customerId,
        proofAccepted: true,
      }),
    (error: unknown) => error instanceof ValidationError && error.message === "customer is already linked",
  );
  const unchanged = await runtime.pool.query<{ customer_id: string; status: string }>(
    "SELECT customer_id, status FROM appointments WHERE id = $1",
    [second.appointmentId],
  );
  assert.equal(unchanged.rows[0]?.customer_id, customerId);
  assert.equal(unchanged.rows[0]?.status, "no_show");
  const history = await app.listMyAppointments({ actorIdentityId: claimant, businessId });
  assert.deepEqual(history.map((row) => row.appointmentId), [second.appointmentId]);
});
