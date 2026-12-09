import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { ValidationError } from "../../errors.js";
import { configureShop, createTestApp } from "../test-support.js";

test("setup requires an identity and keeps the last owner", async () => {
  const app = createTestApp();
  await assert.rejects(
    () =>
      app.initializeBusiness({
        actorIdentityId: randomUUID(),
        name: "Orphan Cuts",
        timeZone: "America/New_York",
        currency: "USD",
        slotIntervalMinutes: 15,
        bookingHorizonDays: 60,
      }),
    ValidationError,
  );
  await assert.rejects(
    () =>
      app.initializeBusiness({
        actorIdentityId: randomUUID(),
        name: "Bad Zone",
        timeZone: "Not/AZone",
        currency: "USD",
        slotIntervalMinutes: 15,
        bookingHorizonDays: 60,
      }),
    ValidationError,
  );
  const shop = await configureShop(app);
  const second = await app.registerAccount({ login: "second@example.test", password: "example-owner-pass" });
  await app.grantStaffAccess({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    userIdentityId: second.userIdentityId,
    role: "owner",
    appointmentScope: "business",
  });
  await app.revokeStaffAccess({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    userIdentityId: shop.actorIdentityId,
  });
  await assert.rejects(
    () =>
      app.revokeStaffAccess({
        actorIdentityId: second.userIdentityId,
        businessId: shop.businessId,
        userIdentityId: second.userIdentityId,
      }),
    ValidationError,
  );
  await assert.rejects(
    () =>
      app.grantStaffAccess({
        actorIdentityId: second.userIdentityId,
        businessId: shop.businessId,
        userIdentityId: second.userIdentityId,
        role: "staff",
        appointmentScope: "business",
      }),
    (error: unknown) => error instanceof ValidationError && error.message === "last owner cannot be removed",
  );
  assert.equal((await app.ports.store.findStaffAccess(shop.businessId, second.userIdentityId))?.role, "owner");
});

test("a business with appointment history cannot change its time zone", async () => {
  const app = createTestApp();
  const shop = await configureShop(app);
  const { starts } = await app.listAvailability({
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    localDate: "2026-12-14",
  });
  const start = starts[0];
  assert.ok(start);
  await app.book({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start,
    customerName: "Casey Client",
    customerContact: "casey@example.test",
    idempotencyKey: "profile-history",
  });
  const before = await app.readBusiness(shop.businessId);
  await assert.rejects(
    () =>
      app.updateBusinessProfile({
        actorIdentityId: shop.actorIdentityId,
        businessId: shop.businessId,
        name: "Renamed Cuts",
        timeZone: "UTC",
        currency: before.currency,
      }),
    (error: unknown) =>
      error instanceof ValidationError && error.message === "time zone and currency are fixed after appointment history",
  );
  assert.deepEqual(await app.readBusiness(shop.businessId), before);
});
