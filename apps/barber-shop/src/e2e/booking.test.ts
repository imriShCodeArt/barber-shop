import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { FixedClock, migrate, openTestSchema, testDatabaseUrl } from "@barber-shop/adapters";
import { DenialError, ValidationError } from "@barber-shop/core";
import { createBarberShopRuntime } from "../index.js";

const databaseUrl = testDatabaseUrl();
const skip = !databaseUrl;
const opened = databaseUrl ? await openTestSchema(databaseUrl) : undefined;
const runtime = databaseUrl && opened
  ? createBarberShopRuntime(databaseUrl, {
      pool: opened.pool,
      clock: new FixedClock(new Date("2026-12-08T12:00:00.000Z")),
    })
  : undefined;

after(async () => {
  await opened?.close();
});

test("configures a business, lists availability without reserving, then books with authorization", { skip }, async () => {
  assert.ok(runtime);
  await migrate(runtime.pool);

  const login = `owner-${randomUUID()}@example.test`;
  const actorIdentityId = await runtime.app.ports.identity.register({ login, password: "example-owner-pass" });
  const { businessId } = await runtime.app.initializeBusiness({
    actorIdentityId,
    name: "Slice Cuts",
    timeZone: "America/New_York",
    currency: "USD",
    slotIntervalMinutes: 15,
    bookingHorizonDays: 60,
  });
  const { workerId } = await runtime.app.addWorker({ actorIdentityId, businessId, displayName: "Alex" });
  const { serviceId } = await runtime.app.addService({
    actorIdentityId,
    businessId,
    name: "Cut",
    price: "25",
    durationSeconds: 1800,
  });
  await runtime.app.assignWorkerService({ actorIdentityId, businessId, workerId, serviceId });
  await runtime.app.setWeeklyHours({
    actorIdentityId,
    businessId,
    workerId,
    weekday: 1,
    startLocal: "09:00",
    endLocal: "17:00",
  });

  const { starts } = await runtime.app.listAvailability({
    businessId,
    workerId,
    serviceIds: [serviceId],
    localDate: "2026-12-14",
  });
  assert.ok(starts.length > 1);
  const start = starts[0];
  assert.ok(start);

  const occupancyBeforeQuote = await runtime.pool.query("SELECT count(*)::int AS n FROM appointment_occupancy");
  assert.equal(occupancyBeforeQuote.rows[0]?.["n"], 0);
  const quoted = await runtime.app.quote({ businessId, workerId, serviceIds: [serviceId], start });
  assert.equal(quoted.items[0]?.durationSeconds, 1800);
  const occupancyAfterQuote = await runtime.pool.query("SELECT count(*)::int AS n FROM appointment_occupancy");
  assert.equal(occupancyAfterQuote.rows[0]?.["n"], 0);

  const booked = await runtime.app.book({
    actorIdentityId,
    businessId,
    workerId,
    serviceIds: [serviceId],
    start,
    customerName: "Casey Client",
    customerContact: "casey@example.test",
    idempotencyKey: "slice-book-1",
  });
  const occupancyAfterBook = await runtime.pool.query("SELECT count(*)::int AS n FROM appointment_occupancy");
  assert.equal(occupancyAfterBook.rows[0]?.["n"], 1);
  const persisted = await runtime.pool.query("SELECT status FROM appointments WHERE id = $1", [booked.appointmentId]);
  assert.equal(persisted.rows[0]?.["status"], "confirmed");

  const remaining = await runtime.app.listAvailability({
    businessId,
    workerId,
    serviceIds: [serviceId],
    localDate: "2026-12-14",
  });
  assert.equal(
    remaining.starts.some((slot) => slot.getTime() === start.getTime()),
    false,
  );

  await assert.rejects(
    () =>
      runtime.app.book({
        actorIdentityId,
        businessId,
        workerId,
        serviceIds: [serviceId],
        start,
        customerName: "Casey Client",
        customerContact: "casey@example.test",
        idempotencyKey: "slice-book-2",
      }),
    ValidationError,
  );

  const nextStart = remaining.starts[0];
  assert.ok(nextStart);
  await assert.rejects(
    () =>
      runtime.app.book({
        actorIdentityId: randomUUID(),
        businessId,
        workerId,
        serviceIds: [serviceId],
        start: nextStart,
        customerName: "Casey Client",
        customerContact: "casey@example.test",
        idempotencyKey: "slice-denied",
      }),
    (error: unknown) => {
      assert.ok(error instanceof DenialError);
      assert.equal(error.message, "not authorized");
      return true;
    },
  );
  const occupancyAfterDenial = await runtime.pool.query("SELECT count(*)::int AS n FROM appointment_occupancy");
  assert.equal(occupancyAfterDenial.rows[0]?.["n"], 1);
});
