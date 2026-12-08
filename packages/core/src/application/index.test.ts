import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { DenialError, ValidationError } from "../errors.js";
import { occupancyOverlaps, type OccupiedInterval } from "../modules/booking/overlap.js";
import type { CorePorts, FutureConfirmedItem, IdentityPort, OperationalStore, WorkingHourRecord } from "../ports/index.js";
import { createApplicationBoundary } from "./index.js";

function createMemoryIdentity(): IdentityPort {
  const users = new Map<string, { id: string; login: string; password: string }>();
  const sessions = new Map<string, { userId: string; revoked: boolean }>();
  const recoveries: { login: string; secret: string; expiresAt: Date; consumed: boolean }[] = [];

  return {
    async register(input) {
      if ([...users.values()].some((user) => user.login === input.login)) {
        throw new ValidationError("login unavailable");
      }
      const id = randomUUID();
      users.set(id, { id, login: input.login, password: input.password });
      return id;
    },
    async authenticate(input) {
      return [...users.values()].find((user) => user.login === input.login && user.password === input.password)?.id;
    },
    async exists(userIdentityId) {
      return users.has(userIdentityId);
    },
    async openSession(userIdentityId) {
      const sessionId = randomUUID();
      sessions.set(sessionId, { userId: userIdentityId, revoked: false });
      return sessionId;
    },
    async signOut(sessionId) {
      const session = sessions.get(sessionId);
      if (session) {
        session.revoked = true;
      }
    },
    async resolveSession(sessionId) {
      const session = sessions.get(sessionId);
      if (!session || session.revoked) {
        return undefined;
      }
      return session.userId;
    },
    async beginAccountRecovery(input) {
      const user = [...users.values()].find((row) => row.login === input.login);
      if (!user) {
        return undefined;
      }
      for (const grant of recoveries) {
        if (grant.login === input.login && !grant.consumed) {
          grant.consumed = true;
        }
      }
      const secret = `recover-${recoveries.length}`;
      recoveries.push({ login: input.login, secret, expiresAt: input.expiresAt, consumed: false });
      return secret;
    },
    async completeAccountRecovery(input) {
      const grant = recoveries.find(
        (row) => row.login === input.login && row.secret === input.secret && !row.consumed && input.now < row.expiresAt,
      );
      const user = [...users.values()].find((row) => row.login === input.login);
      if (!grant || !user) {
        return false;
      }
      user.password = input.newPassword;
      grant.consumed = true;
      for (const session of sessions.values()) {
        if (session.userId === user.id) {
          session.revoked = true;
        }
      }
      return true;
    },
  };
}

function createMemoryStore(): OperationalStore {
  const businesses = new Map<string, Awaited<ReturnType<OperationalStore["getBusiness"]>>>();
  const staff = new Map<string, NonNullable<Awaited<ReturnType<OperationalStore["findStaffAccess"]>>>>();
  const workers = new Map<string, NonNullable<Awaited<ReturnType<OperationalStore["getWorker"]>>>>();
  const categories = new Map<string, NonNullable<Awaited<ReturnType<OperationalStore["getCategory"]>>>>();
  const services = new Map<string, NonNullable<Awaited<ReturnType<OperationalStore["getService"]>>>>();
  const workerServices = new Map<string, NonNullable<Awaited<ReturnType<OperationalStore["getWorkerService"]>>>>();
  const hours = new Map<string, WorkingHourRecord[]>();
  const occupancy: OccupiedInterval[] = [];
  const idempotency = new Map<string, string>();
  const appointments = new Map<string, { id: string; businessId: string; status: string; revisionId?: string }>();
  const revisions = new Map<string, { id: string; workerId: string; scheduledStart: Date }>();
  const agreed: { revisionId: string; serviceId: string; agreedPrice: string; agreedDurationSeconds: number }[] = [];

  return {
    async insertBusiness(row) {
      businesses.set(row.id, row);
    },
    async updateBusiness(row) {
      businesses.set(row.id, row);
    },
    async getBusiness(id) {
      return businesses.get(id);
    },
    async countAppointments(businessId) {
      return [...appointments.values()].filter((row) => row.businessId === businessId).length;
    },
    async insertStaffAccess(row) {
      staff.set(`${row.businessId}:${row.userIdentityId}`, row);
    },
    async updateStaffAccess(row) {
      staff.set(`${row.businessId}:${row.userIdentityId}`, row);
    },
    async findStaffAccess(businessId, userIdentityId) {
      return staff.get(`${businessId}:${userIdentityId}`);
    },
    async lockActiveOwners(businessId) {
      return [...staff.values()].filter((row) => row.businessId === businessId && row.role === "owner" && !row.revokedAt);
    },
    async insertWorker(row) {
      workers.set(row.id, row);
    },
    async updateWorker(row) {
      workers.set(row.id, row);
    },
    async getWorker(id) {
      return workers.get(id);
    },
    async insertCategory(row) {
      categories.set(row.id, row);
    },
    async getCategory(id) {
      return categories.get(id);
    },
    async insertService(row) {
      services.set(row.id, row);
    },
    async updateService(row) {
      services.set(row.id, row);
    },
    async getService(id) {
      return services.get(id);
    },
    async insertWorkerService(row) {
      workerServices.set(`${row.workerId}:${row.serviceId}`, row);
    },
    async updateWorkerService(row) {
      const current = workerServices.get(`${row.workerId}:${row.serviceId}`);
      workerServices.set(`${row.workerId}:${row.serviceId}`, { ...current, ...row });
    },
    async deleteWorkerService(workerId, serviceId) {
      workerServices.delete(`${workerId}:${serviceId}`);
    },
    async getWorkerService(workerId, serviceId) {
      return workerServices.get(`${workerId}:${serviceId}`);
    },
    async listFutureConfirmedItems(businessId, now) {
      const items: FutureConfirmedItem[] = [];
      for (const appointment of appointments.values()) {
        if (appointment.businessId !== businessId || appointment.status !== "confirmed" || !appointment.revisionId) {
          continue;
        }
        const revision = revisions.get(appointment.revisionId);
        if (!revision || !(now < revision.scheduledStart)) {
          continue;
        }
        for (const item of agreed.filter((row) => row.revisionId === revision.id)) {
          items.push({
            appointmentId: appointment.id,
            workerId: revision.workerId,
            serviceId: item.serviceId,
            agreedPrice: item.agreedPrice,
            agreedDurationSeconds: item.agreedDurationSeconds,
          });
        }
      }
      return items;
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
    async insertAppointment(row) {
      appointments.set(row.id, { id: row.id, businessId: row.businessId, status: row.status });
    },
    async insertRevision(row) {
      revisions.set(row.id, { id: row.id, workerId: row.workerId, scheduledStart: row.scheduledStart });
    },
    async insertAppointmentService(row) {
      agreed.push({
        revisionId: row.revisionId,
        serviceId: row.serviceId,
        agreedPrice: row.agreedPrice,
        agreedDurationSeconds: row.agreedDurationSeconds,
      });
    },
    async setCurrentRevision(appointmentId, _businessId, revisionId) {
      const appointment = appointments.get(appointmentId);
      if (appointment) {
        appointment.revisionId = revisionId;
      }
    },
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
    identity: createMemoryIdentity(),
    entitlement: { verify: async () => ({ verified: false }) },
    guestDelivery: { deliver: async () => undefined },
    unitOfWork: { execute: async (work) => work() },
    store: createMemoryStore(),
  } satisfies CorePorts;
  return createApplicationBoundary(ports);
}

async function configureShop(app: ReturnType<typeof createApplicationBoundary>) {
  const { userIdentityId: actorIdentityId } = await app.registerAccount({
    login: "owner@example.test",
    password: "example-owner-pass",
  });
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
  await assert.rejects(
    () =>
      app.updateBusinessProfile({
        actorIdentityId: shop.actorIdentityId,
        businessId: shop.businessId,
        name: "Renamed Cuts",
        timeZone: "UTC",
        currency: "USD",
      }),
    ValidationError,
  );
  assert.equal((await app.readBusiness(shop.businessId)).timeZone, "America/New_York");
});

test("registration does not grant staff and recovery replaces the password", async () => {
  const app = createTestApp();
  const registered = await app.registerAccount({ login: "guest@example.test", password: "example-owner-pass" });
  const shop = await configureShop(app);
  await assert.rejects(
    () => app.addService({ actorIdentityId: registered.userIdentityId, businessId: shop.businessId, name: "Trim", price: "10", durationSeconds: 900 }),
    DenialError,
  );
  const session = await app.signIn({ login: "guest@example.test", password: "example-owner-pass" });
  assert.equal(session?.userIdentityId, registered.userIdentityId);
  assert.ok(session);
  await app.signOut({ sessionId: session.sessionId });
  assert.equal(await app.authenticatedIdentity(session.sessionId), undefined);
  const recovery = await app.requestAccountRecovery({ login: "guest@example.test" });
  assert.ok(recovery);
  await app.completeAccountRecovery({
    login: "guest@example.test",
    secret: recovery.secret,
    newPassword: "replacement-pass",
  });
  assert.equal(await app.signIn({ login: "guest@example.test", password: "example-owner-pass" }), undefined);
  const next = await app.signIn({ login: "guest@example.test", password: "replacement-pass" });
  assert.equal(next?.userIdentityId, registered.userIdentityId);
  await assert.rejects(
    () => app.completeAccountRecovery({ login: "guest@example.test", secret: recovery.secret, newPassword: "another-pass-1" }),
    ValidationError,
  );
});
