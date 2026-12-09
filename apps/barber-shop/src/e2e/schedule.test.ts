import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { FixedClock, migrate, openTestSchema, testDatabaseUrl } from "@barber-shop/adapters";
import { ValidationError } from "@barber-shop/core";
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

test("schedule edits, disruptions and overlapping occupancy persist", { skip }, async () => {
  assert.ok(runtime);
  await migrate(runtime.pool);

  const login = `owner-${randomUUID()}@example.test`;
  const actorIdentityId = await runtime.app.ports.identity.register({ login, password: "example-owner-pass" });
  const { businessId } = await runtime.app.initializeBusiness({
    actorIdentityId,
    name: "Schedule Cuts",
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

  const listed = await runtime.app.listAvailability({
    businessId,
    workerId,
    serviceIds: [serviceId],
    localDate: "2026-12-14",
  });
  const start = listed.starts[0];
  const adjacent = listed.starts.find((slot) => start && slot.getTime() === start.getTime() + 30 * 60 * 1000);
  const contested = listed.starts.find((slot) => start && slot.getTime() === start.getTime() + 2 * 60 * 60 * 1000);
  assert.ok(start);
  assert.ok(adjacent);
  assert.ok(contested);
  const occupancyBefore = await runtime.pool.query("SELECT count(*)::int AS n FROM appointment_occupancy");
  assert.equal(occupancyBefore.rows[0]?.["n"], 0);

  const booked = await runtime.app.book({
    actorIdentityId,
    businessId,
    workerId,
    serviceIds: [serviceId],
    start,
    customerName: "Casey Client",
    customerContact: "casey@example.test",
    idempotencyKey: "schedule-book-1",
  });
  await runtime.app.book({
    actorIdentityId,
    businessId,
    workerId,
    serviceIds: [serviceId],
    start: adjacent,
    customerName: "Riley Client",
    customerContact: "riley@example.test",
    idempotencyKey: "schedule-book-2",
  });

  const raced = await Promise.allSettled([
    runtime.app.book({
      actorIdentityId,
      businessId,
      workerId,
      serviceIds: [serviceId],
      start: contested,
      customerName: "Jordan Client",
      customerContact: "jordan@example.test",
      idempotencyKey: "schedule-race-a",
    }),
    runtime.app.book({
      actorIdentityId,
      businessId,
      workerId,
      serviceIds: [serviceId],
      start: contested,
      customerName: "Jordan Client",
      customerContact: "jordan@example.test",
      idempotencyKey: "schedule-race-b",
    }),
  ]);
  assert.equal(raced.filter((result) => result.status === "fulfilled").length, 1);
  assert.equal(raced.filter((result) => result.status === "rejected").length, 1);
  const occupancy = await runtime.pool.query("SELECT count(*)::int AS n FROM appointment_occupancy");
  assert.equal(occupancy.rows[0]?.["n"], 3);

  await assert.rejects(
    () =>
      runtime.app.setWeeklyHours({
        actorIdentityId,
        businessId,
        workerId,
        weekday: 1,
        startLocal: "12:00",
        endLocal: "17:00",
      }),
    ValidationError,
  );
  const hours = await runtime.pool.query<{ start_local: string }>(
    "SELECT to_char(start_local, 'HH24:MI') AS start_local FROM working_hours WHERE worker_id = $1 AND weekday = 1 AND NOT is_break",
    [workerId],
  );
  assert.equal(hours.rows[0]?.start_local, "09:00");

  await runtime.app.setScheduleException({
    actorIdentityId,
    businessId,
    workerId,
    localDate: "2026-12-14",
    intervals: [],
    isDisruption: true,
  });
  const affected = await runtime.app.listAffectedAppointments({ actorIdentityId, businessId });
  assert.equal(affected.length, 3);
  assert.ok(affected.some((row) => row.appointmentId === booked.appointmentId));
  assert.equal(Object.hasOwn(affected[0] ?? {}, "customerName"), false);
  const closed = await runtime.app.listAvailability({
    businessId,
    workerId,
    serviceIds: [serviceId],
    localDate: "2026-12-14",
  });
  assert.equal(closed.starts.length, 0);
  const stillThere = await runtime.pool.query("SELECT count(*)::int AS n FROM appointment_occupancy");
  assert.equal(stillThere.rows[0]?.["n"], 3);
});
