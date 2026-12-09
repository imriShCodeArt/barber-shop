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

test("setup, staff, catalog and account recovery persist without changing agreed bookings", { skip }, async () => {
  assert.ok(runtime);
  await migrate(runtime.pool);

  await assert.rejects(
    () =>
      runtime.app.initializeBusiness({
        actorIdentityId: randomUUID(),
        name: "Orphan Cuts",
        timeZone: "America/New_York",
        currency: "USD",
        slotIntervalMinutes: 15,
        bookingHorizonDays: 60,
      }),
    ValidationError,
  );
  const businesses = await runtime.pool.query("SELECT count(*)::int AS n FROM businesses");
  assert.equal(businesses.rows[0]?.["n"], 0);

  const owner = await runtime.app.registerAccount({ login: `owner-${randomUUID()}@example.test`, password: "example-owner-pass" });
  const { businessId } = await runtime.app.initializeBusiness({
    actorIdentityId: owner.userIdentityId,
    name: "Slice Cuts",
    timeZone: "America/New_York",
    currency: "USD",
    slotIntervalMinutes: 15,
    bookingHorizonDays: 60,
  });
  const identitiesBeforeWorker = await runtime.pool.query("SELECT count(*)::int AS n FROM user_identities");
  const { workerId } = await runtime.app.addWorker({ actorIdentityId: owner.userIdentityId, businessId, displayName: "Alex" });
  const identitiesAfterWorker = await runtime.pool.query("SELECT count(*)::int AS n FROM user_identities");
  assert.equal(identitiesAfterWorker.rows[0]?.["n"], identitiesBeforeWorker.rows[0]?.["n"]);

  const category = await runtime.app.addServiceCategory({
    actorIdentityId: owner.userIdentityId,
    businessId,
    name: "Cuts",
  });
  const { serviceId } = await runtime.app.addService({
    actorIdentityId: owner.userIdentityId,
    businessId,
    name: "Cut",
    price: "25",
    durationSeconds: 1800,
    categoryId: category.categoryId,
  });
  await runtime.app.assignWorkerService({
    actorIdentityId: owner.userIdentityId,
    businessId,
    workerId,
    serviceId,
    priceOverride: "30",
  });
  await runtime.app.setWeeklyHours({
    actorIdentityId: owner.userIdentityId,
    businessId,
    workerId,
    weekday: 1,
    startLocal: "09:00",
    endLocal: "17:00",
  });

  const customerLogin = `customer-${randomUUID()}@example.test`;
  const customer = await runtime.app.registerAccount({ login: customerLogin, password: "example-owner-pass" });
  const staffRows = await runtime.pool.query("SELECT count(*)::int AS n FROM staff_access WHERE user_identity_id = $1", [
    customer.userIdentityId,
  ]);
  assert.equal(staffRows.rows[0]?.["n"], 0);
  await assert.rejects(
    () => runtime.app.addWorker({ actorIdentityId: customer.userIdentityId, businessId, displayName: "Pat" }),
    DenialError,
  );

  const { starts } = await runtime.app.listAvailability({
    businessId,
    workerId,
    serviceIds: [serviceId],
    localDate: "2026-12-14",
  });
  const start = starts[0];
  assert.ok(start);
  const booked = await runtime.app.book({
    actorIdentityId: owner.userIdentityId,
    businessId,
    workerId,
    serviceIds: [serviceId],
    start,
    customerName: "Casey Client",
    customerContact: "casey@example.test",
    idempotencyKey: "setup-book",
  });
  await runtime.app.updateService({
    actorIdentityId: owner.userIdentityId,
    businessId,
    serviceId,
    name: "Cut",
    price: "40",
    durationSeconds: 1800,
    active: true,
    categoryId: category.categoryId,
  });
  const agreed = await runtime.pool.query(
    "SELECT agreed_price::text AS price FROM appointment_services WHERE service_id = $1",
    [serviceId],
  );
  assert.equal(String(agreed.rows[0]?.["price"]).startsWith("30"), true);
  await assert.rejects(
    () =>
      runtime.app.updateService({
        actorIdentityId: owner.userIdentityId,
        businessId,
        serviceId,
        name: "Cut",
        price: "40",
        durationSeconds: 1800,
        active: false,
        categoryId: category.categoryId,
      }),
    ValidationError,
  );
  const stillActive = await runtime.pool.query("SELECT active FROM services WHERE id = $1", [serviceId]);
  assert.equal(stillActive.rows[0]?.["active"], true);
  await assert.rejects(
    () =>
      runtime.app.updateBusinessProfile({
        actorIdentityId: owner.userIdentityId,
        businessId,
        name: "Slice Cuts",
        timeZone: "UTC",
        currency: "EUR",
      }),
    ValidationError,
  );
  const profile = await runtime.app.readBusiness(businessId);
  assert.equal(profile.timeZone, "America/New_York");
  assert.equal(profile.currency, "USD");

  const other = await runtime.app.registerAccount({ login: `other-${randomUUID()}@example.test`, password: "example-owner-pass" });
  await runtime.app.grantStaffAccess({
    actorIdentityId: owner.userIdentityId,
    businessId,
    userIdentityId: other.userIdentityId,
    role: "owner",
    appointmentScope: "business",
  });
  await runtime.app.revokeStaffAccess({
    actorIdentityId: owner.userIdentityId,
    businessId,
    userIdentityId: owner.userIdentityId,
  });
  await assert.rejects(
    () =>
      runtime.app.revokeStaffAccess({
        actorIdentityId: other.userIdentityId,
        businessId,
        userIdentityId: other.userIdentityId,
      }),
    ValidationError,
  );
  const owners = await runtime.pool.query(
    "SELECT count(*)::int AS n FROM staff_access WHERE business_id = $1 AND role = 'owner' AND revoked_at IS NULL",
    [businessId],
  );
  assert.equal(owners.rows[0]?.["n"], 1);

  assert.equal(await runtime.app.signIn({ login: customerLogin, password: "wrong" }), undefined);
  const signedIn = await runtime.app.signIn({ login: customerLogin, password: "example-owner-pass" });
  assert.ok(signedIn);
  await runtime.app.signOut({ sessionId: signedIn.sessionId });
  assert.equal(await runtime.app.authenticatedIdentity(signedIn.sessionId), undefined);

  const recovery = await runtime.app.requestAccountRecovery({ login: customerLogin });
  assert.ok(recovery);
  await runtime.app.completeAccountRecovery({ login: customerLogin, secret: recovery.secret, newPassword: "replacement-pass" });
  assert.equal(await runtime.app.signIn({ login: customerLogin, password: "example-owner-pass" }), undefined);
  assert.ok(await runtime.app.signIn({ login: customerLogin, password: "replacement-pass" }));
  assert.equal(booked.appointmentId.length > 0, true);
});
