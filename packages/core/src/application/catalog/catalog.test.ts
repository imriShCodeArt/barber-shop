import assert from "node:assert/strict";
import { test } from "node:test";
import { DenialError, ValidationError } from "../../errors.js";
import { configureShop, createTestApp } from "../test-support.js";

test("a customer cannot add a worker to the catalog", async () => {
  const app = createTestApp();
  const shop = await configureShop(app);
  const stranger = await app.registerAccount({ login: "customer@example.test", password: "example-owner-pass" });
  await assert.rejects(
    () => app.addWorker({ actorIdentityId: stranger.userIdentityId, businessId: shop.businessId, displayName: "Pat" }),
    DenialError,
  );
});

test("catalog edits do not change agreed bookings and cannot invalidate future ones", async () => {
  const app = createTestApp();
  const shop = await configureShop(app);
  const category = await app.addServiceCategory({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    name: "Cuts",
  });
  await app.updateService({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    serviceId: shop.serviceId,
    name: "Cut",
    price: "25",
    durationSeconds: 1800,
    active: true,
    categoryId: category.categoryId,
  });
  await app.updateWorkerService({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceId: shop.serviceId,
    priceOverride: "30",
  });
  const terms = await app.readEffectiveTerms({
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
  });
  assert.equal(terms.items[0]?.price, "30");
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
    idempotencyKey: "catalog-book",
  });
  await app.updateService({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    serviceId: shop.serviceId,
    name: "Cut",
    price: "40",
    durationSeconds: 1800,
    active: true,
    categoryId: category.categoryId,
  });
  const agreed = await app.ports.store.listFutureConfirmedItems(shop.businessId, new Date("2026-12-08T12:00:00.000Z"));
  assert.equal(agreed[0]?.agreedPrice, "30");
  await assert.rejects(
    () =>
      app.updateService({
        actorIdentityId: shop.actorIdentityId,
        businessId: shop.businessId,
        serviceId: shop.serviceId,
        name: "Cut",
        price: "40",
        durationSeconds: 1800,
        active: false,
        categoryId: category.categoryId,
      }),
    ValidationError,
  );
  assert.equal((await app.ports.store.getService(shop.serviceId))?.active, true);
  assert.equal((await app.ports.store.getService(shop.serviceId))?.defaultPrice, "40");
});
