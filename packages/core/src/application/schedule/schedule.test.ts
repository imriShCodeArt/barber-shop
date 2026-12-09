import assert from "node:assert/strict";
import { test } from "node:test";
import { DenialError, ValidationError } from "../../errors.js";
import { configureShop, createTestApp } from "../test-support.js";

test("own-worker staff cannot change even their own weekly hours", async () => {
  const app = createTestApp();
  const { actorIdentityId, businessId, workerId } = await configureShop(app);
  const { userIdentityId } = await app.registerAccount({
    login: "worker@example.test",
    password: "example-worker-pass",
  });
  await app.grantStaffAccess({
    actorIdentityId,
    businessId,
    userIdentityId,
    role: "staff",
    appointmentScope: "own_worker",
    workerId,
  });
  const before = structuredClone(await app.ports.store.listWorkingHours(workerId));

  await assert.rejects(
    () => app.setWeeklyHours({
      actorIdentityId: userIdentityId,
      businessId,
      workerId,
      weekday: 1,
      startLocal: "10:00",
      endLocal: "16:00",
    }),
    DenialError,
  );
  assert.deepEqual(await app.ports.store.listWorkingHours(workerId), before);
});

test("adjacent bookings succeed, ordinary schedule edits wait, and a disruption lists affected appointments", async () => {
  const app = createTestApp();
  const shop = await configureShop(app);
  const { starts } = await app.listAvailability({
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    localDate: "2026-12-14",
  });
  const first = starts[0];
  assert.ok(first);
  const adjacent = new Date(first.getTime() + 30 * 60 * 1000);
  assert.ok(starts.some((start) => start.getTime() === adjacent.getTime()));
  await app.book({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start: first,
    customerName: "Casey Client",
    customerContact: "casey@example.test",
    idempotencyKey: "adjacent-1",
  });
  const second = await app.book({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start: adjacent,
    customerName: "Riley Client",
    customerContact: "riley@example.test",
    idempotencyKey: "adjacent-2",
  });
  assert.equal((await app.ports.store.listOccupancy(shop.workerId)).length, 2);
  await assert.rejects(
    () =>
      app.book({
        actorIdentityId: shop.actorIdentityId,
        businessId: shop.businessId,
        workerId: shop.workerId,
        serviceIds: [shop.serviceId],
        start: first,
        customerName: "Casey Client",
        customerContact: "casey@example.test",
        idempotencyKey: "adjacent-overlap",
      }),
    ValidationError,
  );

  await assert.rejects(
    () =>
      app.setWeeklyHours({
        actorIdentityId: shop.actorIdentityId,
        businessId: shop.businessId,
        workerId: shop.workerId,
        weekday: 1,
        startLocal: "12:00",
        endLocal: "17:00",
      }),
    ValidationError,
  );
  assert.equal((await app.ports.store.listWorkingHours(shop.workerId)).find((row) => row.weekday === 1)?.startLocal, "09:00");
  await assert.rejects(
    () =>
      app.setWeeklySchedule({
        actorIdentityId: shop.actorIdentityId,
        businessId: shop.businessId,
        workerId: shop.workerId,
        weekday: 1,
        intervals: [
          { startLocal: "09:00", endLocal: "17:00", isBreak: false },
          { startLocal: "09:00", endLocal: "10:00", isBreak: true },
        ],
      }),
    ValidationError,
  );
  assert.equal((await app.ports.store.listWorkingHours(shop.workerId)).some((row) => row.isBreak), false);
  await assert.rejects(
    () =>
      app.addBusinessClosure({
        actorIdentityId: shop.actorIdentityId,
        businessId: shop.businessId,
        start: first,
        end: adjacent,
        isDisruption: false,
      }),
    ValidationError,
  );
  assert.equal((await app.ports.store.listClosures(shop.businessId)).length, 0);

  await app.addBusinessClosure({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    start: first,
    end: adjacent,
    isDisruption: true,
  });
  const affected = await app.listAffectedAppointments({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
  });
  assert.deepEqual(
    affected.map((row) => row.appointmentId),
    [(await app.ports.store.listConfirmedOccupancy(shop.businessId)).find((row) => row.start.getTime() === first.getTime())?.appointmentId],
  );
  assert.equal(Object.hasOwn(affected[0] ?? {}, "customerName"), false);
  const open = await app.listAvailability({
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    localDate: "2026-12-14",
  });
  assert.equal(open.starts.some((start) => start.getTime() === first.getTime()), false);
  assert.equal((await app.ports.store.listOccupancy(shop.workerId)).length, 2);

  await app.setScheduleException({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    localDate: "2026-12-14",
    intervals: [],
    isDisruption: true,
  });
  const both = await app.listAffectedAppointments({ actorIdentityId: shop.actorIdentityId, businessId: shop.businessId });
  assert.equal(both.length, 2);
  assert.ok(both.some((row) => row.appointmentId === second.appointmentId));
  const closedDay = await app.listAvailability({
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    localDate: "2026-12-14",
  });
  assert.equal(closedDay.starts.length, 0);
  await assert.rejects(
    () =>
      app.clearScheduleException({
        actorIdentityId: shop.actorIdentityId,
        businessId: shop.businessId,
        workerId: shop.workerId,
        localDate: "2026-12-14",
      }),
    ValidationError,
  );
  assert.equal((await app.ports.store.getScheduleException(shop.workerId, "2026-12-14"))?.intervals.length, 0);

  await assert.rejects(
    () =>
      app.setScheduleException({
        actorIdentityId: shop.actorIdentityId,
        businessId: shop.businessId,
        workerId: shop.workerId,
        localDate: "2026-03-08",
        intervals: [{ startLocal: "02:30", endLocal: "03:30", isBreak: false }],
        isDisruption: true,
      }),
    (error: unknown) => error instanceof ValidationError && error.message === "nonexistent or ambiguous local time",
  );
  assert.equal(await app.ports.store.getScheduleException(shop.workerId, "2026-03-08"), undefined);
});
