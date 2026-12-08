import assert from "node:assert/strict";
import { test } from "node:test";
import { DenialError, ValidationError } from "../errors.js";
import { occupancyOverlaps, type OccupiedInterval } from "../modules/booking/overlap.js";
import type { CorePorts, OperationalStore, WorkingHourRecord } from "../ports/index.js";
import { createApplicationBoundary } from "./index.js";

function createMemoryStore(): OperationalStore {
  const businesses = new Map<string, Awaited<ReturnType<OperationalStore["getBusiness"]>>>();
  const staff = new Map<string, NonNullable<Awaited<ReturnType<OperationalStore["findStaffAccess"]>>>>();
  const workers = new Map<string, NonNullable<Awaited<ReturnType<OperationalStore["getWorker"]>>>>();
  const services = new Map<string, NonNullable<Awaited<ReturnType<OperationalStore["getService"]>>>>();
  const workerServices = new Map<string, NonNullable<Awaited<ReturnType<OperationalStore["getWorkerService"]>>>>();
  const hours = new Map<string, WorkingHourRecord[]>();
  const occupancy: OccupiedInterval[] = [];
  const idempotency = new Map<string, string>();

  return {
    async insertBusiness(row) {
      businesses.set(row.id, row);
    },
    async getBusiness(id) {
      return businesses.get(id);
    },
    async insertStaffAccess(row) {
      staff.set(`${row.businessId}:${row.userIdentityId}`, row);
    },
    async findStaffAccess(businessId, userIdentityId) {
      return staff.get(`${businessId}:${userIdentityId}`);
    },
    async insertWorker(row) {
      workers.set(row.id, row);
    },
    async getWorker(id) {
      return workers.get(id);
    },
    async insertService(row) {
      services.set(row.id, row);
    },
    async getService(id) {
      return services.get(id);
    },
    async insertWorkerService(row) {
      workerServices.set(`${row.workerId}:${row.serviceId}`, row);
    },
    async getWorkerService(workerId, serviceId) {
      return workerServices.get(`${workerId}:${serviceId}`);
    },
    async replaceWeeklyHours(input) {
      const current = hours.get(input.workerId) ?? [];
      hours.set(input.workerId, [
        ...current.filter((row) => row.weekday !== input.weekday),
        { weekday: input.weekday, startLocal: input.startLocal, endLocal: input.endLocal, isBreak: false },
      ]);
    },
    async listWorkingHours(workerId) {
      return hours.get(workerId) ?? [];
    },
    async listOccupancy(workerId) {
      return occupancy.filter((row) => row.workerId === workerId);
    },
    async insertCustomer() {},
    async insertAppointment() {},
    async insertRevision() {},
    async insertAppointmentService() {},
    async setCurrentRevision() {},
    async insertOccupancy(row) {
      const interval: OccupiedInterval = { workerId: row.workerId, start: row.start, end: row.end };
      if (occupancy.some((existing) => occupancyOverlaps(existing, interval))) {
        throw new ValidationError("time is not available");
      }
      occupancy.push(interval);
    },
    async findIdempotency(businessId, key) {
      return idempotency.get(`${businessId}:${key}`);
    },
    async insertIdempotency(row) {
      idempotency.set(`${row.businessId}:${row.key}`, row.appointmentId);
    },
  };
}

function createTestApp(): ReturnType<typeof createApplicationBoundary> {
  const ports = {
    clock: { now: () => new Date("2026-12-08T12:00:00.000Z") },
    identity: {
      register: async () => "id",
      authenticate: async () => undefined,
    },
    entitlement: { verify: async () => ({ verified: false }) },
    guestDelivery: { deliver: async () => undefined },
    unitOfWork: { execute: async (work) => work() },
    store: createMemoryStore(),
  } satisfies CorePorts;
  return createApplicationBoundary(ports);
}

async function configureShop(app: ReturnType<typeof createApplicationBoundary>) {
  const actorIdentityId = "owner-1";
  const { businessId } = await app.initializeBusiness({
    actorIdentityId,
    name: "Example Cuts",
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
  return { actorIdentityId, businessId, workerId, serviceId };
}

test("quote and listAvailability do not write occupancy; book persists it", async () => {
  const app = createTestApp();
  const shop = await configureShop(app);
  const { starts } = await app.listAvailability({
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    localDate: "2026-12-14",
  });
  assert.ok(starts.length > 1);
  const start = starts[0];
  assert.ok(start);
  assert.equal((await app.ports.store.listOccupancy(shop.workerId)).length, 0);
  const quoted = await app.quote({
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start,
  });
  assert.equal(quoted.items[0]?.durationSeconds, 1800);
  assert.equal((await app.ports.store.listOccupancy(shop.workerId)).length, 0);
  const first = await app.book({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start,
    customerName: "Casey Client",
    customerContact: "casey@example.test",
    idempotencyKey: "book-1",
  });
  assert.equal((await app.ports.store.listOccupancy(shop.workerId)).length, 1);
  const remaining = await app.listAvailability({
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    localDate: "2026-12-14",
  });
  assert.equal(
    remaining.starts.some((slot) => slot.getTime() === start.getTime()),
    false,
  );
  const again = await app.book({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start,
    customerName: "Casey Client",
    customerContact: "casey@example.test",
    idempotencyKey: "book-1",
  });
  assert.equal(again.appointmentId, first.appointmentId);
  await assert.rejects(
    () =>
      app.book({
        actorIdentityId: shop.actorIdentityId,
        businessId: shop.businessId,
        workerId: shop.workerId,
        serviceIds: [shop.serviceId],
        start,
        customerName: "Casey Client",
        customerContact: "casey@example.test",
        idempotencyKey: "book-2",
      }),
    ValidationError,
  );
});

test("unauthorized book is a generic denial and writes nothing", async () => {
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
  await assert.rejects(
    () =>
      app.book({
        actorIdentityId: "stranger",
        businessId: shop.businessId,
        workerId: shop.workerId,
        serviceIds: [shop.serviceId],
        start,
        customerName: "Casey Client",
        customerContact: "casey@example.test",
        idempotencyKey: "denied",
      }),
    (error: unknown) => {
      assert.ok(error instanceof DenialError);
      assert.equal(error.message, "not authorized");
      return true;
    },
  );
  assert.equal((await app.ports.store.listOccupancy(shop.workerId)).length, 0);
});
