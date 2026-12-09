import assert from "node:assert/strict";
import { test } from "node:test";
import { ValidationError } from "../errors.js";
import { hashGuestSecret } from "../guest-secret.js";
import { bookedServices, configureShop, createScenarioApp, createTestApp, denied, reserved } from "./test-support.js";

test("staff see the permitted day in start order and outcomes keep a terminal reservation", async () => {
  const scenario = createScenarioApp();
  const { app } = scenario;
  const shop = await configureShop(app);
  const other = await app.addWorker({ actorIdentityId: shop.actorIdentityId, businessId: shop.businessId, displayName: "Blair" });
  await app.assignWorkerService({ actorIdentityId: shop.actorIdentityId, businessId: shop.businessId, workerId: other.workerId, serviceId: shop.serviceId });
  await app.setWeeklyHours({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: other.workerId,
    weekday: 1,
    startLocal: "09:00",
    endLocal: "17:00",
  });
  const listed = await app.listAvailability({
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    localDate: "2026-12-14",
  });
  const early = listed.starts[0];
  const later = listed.starts[4];
  const overlap = listed.starts[1];
  assert.ok(early);
  assert.ok(later);
  assert.ok(overlap);
  const first = await app.book({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start: later,
    customerName: "Later Client",
    customerContact: "later@example.test",
    idempotencyKey: "day-later",
  });
  const second = await app.book({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start: early,
    customerName: "Early Client",
    customerContact: "early@example.test",
    idempotencyKey: "day-early",
  });
  const blair = await app.book({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: other.workerId,
    serviceIds: [shop.serviceId],
    start: early,
    customerName: "Blair Client",
    customerContact: "blair@example.test",
    idempotencyKey: "day-blair",
  });
  const day = await app.listAppointments({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    fromLocalDate: "2026-12-14",
    toLocalDate: "2026-12-14",
  });
  assert.deepEqual(
    day.map((row) => row.appointmentId),
    [second.appointmentId, blair.appointmentId, first.appointmentId].sort((left, right) => {
      const starts = new Map(day.map((row) => [row.appointmentId, row.start.getTime()]));
      return (starts.get(left) ?? 0) - (starts.get(right) ?? 0) || left.localeCompare(right);
    }),
  );
  assert.deepEqual(
    day.map((row) => row.start.toISOString()),
    [...day.map((row) => row.start.toISOString())].sort(),
  );
  assert.ok(day.every((row) => row.start.getTime() > scenario.app.ports.clock.now().getTime()));
  assert.ok(day.every((row) => row.actions.includes("amend")));
  const empty = await app.listAppointments({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    fromLocalDate: "2026-12-15",
    toLocalDate: "2026-12-15",
  });
  assert.equal(empty.length, 0);
  const limited = await app.registerAccount({ login: "chair@example.test", password: "example-owner-pass" });
  await app.grantStaffAccess({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    userIdentityId: limited.userIdentityId,
    role: "staff",
    appointmentScope: "own_worker",
    workerId: shop.workerId,
  });
  const ownDay = await app.listAppointments({
    actorIdentityId: limited.userIdentityId,
    businessId: shop.businessId,
    fromLocalDate: "2026-12-14",
    toLocalDate: "2026-12-14",
  });
  assert.deepEqual(ownDay.map((row) => row.appointmentId), [second.appointmentId, first.appointmentId]);
  await assert.rejects(
    () =>
      app.listAppointments({
        actorIdentityId: limited.userIdentityId,
        businessId: shop.businessId,
        fromLocalDate: "2026-12-14",
        toLocalDate: "2026-12-14",
        workerId: other.workerId,
      }),
    denied,
  );
  const before = await reserved(app, shop.businessId);
  await assert.rejects(
    () =>
      app.recordOutcome({
        actorIdentityId: shop.actorIdentityId,
        businessId: shop.businessId,
        appointmentId: second.appointmentId,
        outcome: "completed",
        idempotencyKey: "too-soon",
      }),
    (error: unknown) => error instanceof ValidationError && error.message === "appointment has not started",
  );
  assert.equal((await app.ports.store.getAppointment(second.appointmentId))?.status, "confirmed");
  scenario.at(early.toISOString());
  const kept = await reserved(app, shop.businessId);
  const completed = await app.recordOutcome({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    appointmentId: second.appointmentId,
    outcome: "completed",
    idempotencyKey: "done",
  });
  assert.equal(completed.appointmentId, second.appointmentId);
  await app.recordOutcome({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    appointmentId: second.appointmentId,
    outcome: "no_show",
    idempotencyKey: "done",
  });
  assert.equal((await app.ports.store.getAppointment(second.appointmentId))?.status, "completed");
  assert.deepEqual(await reserved(app, shop.businessId), kept);
  const earlyView = await bookedServices(app, second.appointmentId);
  await assert.rejects(
    () =>
      app.amend({
        actorIdentityId: shop.actorIdentityId,
        businessId: shop.businessId,
        appointmentId: second.appointmentId,
        expectedRevisionId: earlyView.revision.id,
        workerId: shop.workerId,
        serviceIds: [shop.serviceId],
        start: listed.starts[8]!,
        accepted: true,
        idempotencyKey: "reopen-amend",
      }),
    (error: unknown) => error instanceof ValidationError && error.message === "appointment is not confirmed",
  );
  await assert.rejects(
    () =>
      app.cancel({
        actorIdentityId: shop.actorIdentityId,
        businessId: shop.businessId,
        appointmentId: second.appointmentId,
        idempotencyKey: "reopen-cancel",
      }),
    (error: unknown) => error instanceof ValidationError && error.message === "appointment is not confirmed",
  );
  await assert.rejects(
    () =>
      app.recordOutcome({
        actorIdentityId: shop.actorIdentityId,
        businessId: shop.businessId,
        appointmentId: second.appointmentId,
        outcome: "no_show",
        idempotencyKey: "other-outcome",
      }),
    (error: unknown) => error instanceof ValidationError && error.message === "appointment is not confirmed",
  );
  const laterView = await bookedServices(app, first.appointmentId);
  await assert.rejects(
    () =>
      app.amend({
        actorIdentityId: shop.actorIdentityId,
        businessId: shop.businessId,
        appointmentId: first.appointmentId,
        expectedRevisionId: laterView.revision.id,
        workerId: shop.workerId,
        serviceIds: [shop.serviceId],
        start: overlap,
        accepted: true,
        idempotencyKey: "overlap-terminal",
      }),
    (error: unknown) => error instanceof ValidationError && error.message === "time is not available",
  );
  assert.equal((await bookedServices(app, first.appointmentId)).revision.id, laterView.revision.id);
  scenario.at(later.toISOString());
  await assert.rejects(
    () =>
      app.recordOutcome({
        actorIdentityId: shop.actorIdentityId,
        businessId: shop.businessId,
        appointmentId: first.appointmentId,
        outcome: "unserved",
        idempotencyKey: "missing-reason",
      }),
    ValidationError,
  );
  await assert.rejects(
    () =>
      app.recordOutcome({
        actorIdentityId: shop.actorIdentityId,
        businessId: shop.businessId,
        appointmentId: first.appointmentId,
        outcome: "unserved",
        reason: "no-show",
        idempotencyKey: "bad-reason",
      }),
    (error: unknown) => error instanceof ValidationError && error.message === "unserved requires a non-no-show reason",
  );
  await app.recordOutcome({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    appointmentId: first.appointmentId,
    outcome: "no_show",
    idempotencyKey: "missed",
  });
  assert.equal((await app.ports.store.getAppointment(first.appointmentId))?.status, "no_show");
  scenario.at(early.toISOString());
  await app.recordOutcome({
    actorIdentityId: limited.userIdentityId,
    businessId: shop.businessId,
    appointmentId: blair.appointmentId,
    outcome: "unserved",
    reason: "Worker unavailable",
    idempotencyKey: "blair-denied",
  }).then(
    () => {
      throw new Error("own-worker outcome should be denied");
    },
    (error: unknown) => {
      assert.ok(denied(error));
    },
  );
  assert.equal((await app.ports.store.getAppointment(blair.appointmentId))?.status, "confirmed");
  await app.recordOutcome({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    appointmentId: blair.appointmentId,
    outcome: "unserved",
    reason: "Worker unavailable",
    idempotencyKey: "blair-unserved",
  });
  assert.equal((await app.ports.store.getAppointment(blair.appointmentId))?.unservedReason, "Worker unavailable");
  assert.deepEqual(
    (await reserved(app, shop.businessId)).map((row) => row.appointmentId).sort(),
    before.map((row) => row.appointmentId).sort(),
  );
  const visible = await app.listAppointments({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    fromLocalDate: "2026-12-14",
    toLocalDate: "2026-12-14",
  });
  assert.deepEqual(
    visible.map((row) => row.status).sort(),
    ["completed", "no_show", "unserved"],
  );
});

test("guest retrieval is appointment-scoped, expiring and does not change the reservation", async () => {
  const scenario = createScenarioApp();
  const { app } = scenario;
  const shop = await configureShop(app);
  const listed = await app.listAvailability({
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    localDate: "2026-12-14",
  });
  const start = listed.starts[0];
  const otherStart = listed.starts[4];
  assert.ok(start);
  assert.ok(otherStart);
  const booked = await app.book({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start,
    customerName: "Casey Client",
    customerContact: "casey@example.test",
    idempotencyKey: "guest-book",
  });
  assert.equal(typeof booked.guestSecret, "string");
  const secret = booked.guestSecret ?? "";
  const again = await app.book({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start,
    customerName: "Casey Client",
    customerContact: "casey@example.test",
    idempotencyKey: "guest-book",
  });
  assert.equal(again.guestSecret, undefined);
  const grants = await app.ports.store.listAppointmentAccess(booked.appointmentId);
  assert.equal(grants.length, 1);
  assert.equal(grants[0]?.secretHash, hashGuestSecret(secret));
  assert.notEqual(grants[0]?.secretHash, secret);
  const before = await reserved(app, shop.businessId);
  const revisionBefore = (await bookedServices(app, booked.appointmentId)).revision.id;
  const view = await app.retrieveGuestAppointment({ secret });
  assert.equal(view.appointmentId, booked.appointmentId);
  assert.equal(view.customerName, "Casey Client");
  assert.deepEqual(view.actions, ["amend", "cancel"]);
  assert.equal(view.items[0]?.serviceName, "Cut");
  assert.deepEqual(await reserved(app, shop.businessId), before);
  assert.equal((await bookedServices(app, booked.appointmentId)).revision.id, revisionBefore);
  assert.equal(scenario.delivered.length, 1);
  const other = await app.book({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start: otherStart,
    customerName: "Other Client",
    customerContact: "other@example.test",
    idempotencyKey: "guest-other",
  });
  const seen = await app.retrieveGuestAppointment({ secret });
  assert.equal(seen.appointmentId, booked.appointmentId);
  assert.notEqual(seen.appointmentId, other.appointmentId);
  const registered = await app.registerAccount({ login: "linked@example.test", password: "example-owner-pass" });
  const linked = await app.book({
    actorIdentityId: registered.userIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start: listed.starts[8],
    customerName: "Linked Client",
    customerContact: "linked@example.test",
    idempotencyKey: "registered-no-grant",
  });
  assert.equal(linked.guestSecret, undefined);
  assert.equal((await app.ports.store.listAppointmentAccess(linked.appointmentId)).length, 0);
  await assert.rejects(() => app.retrieveGuestAppointment({ secret: "not-a-grant" }), denied);
  const expiresAt = grants[0]?.expiresAt.getTime() ?? 0;
  scenario.at(new Date(expiresAt + 1000).toISOString());
  await assert.rejects(() => app.retrieveGuestAppointment({ secret }), denied);
  await assert.rejects(() => app.retrieveGuestAppointment({ secret: "still-unknown" }), denied);
  scenario.at("2026-12-08T12:00:00.000Z");
  const restored = await app.retrieveGuestAppointment({ secret });
  assert.equal(restored.appointmentId, booked.appointmentId);
  await app.cancel({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    appointmentId: booked.appointmentId,
    idempotencyKey: "guest-cancel",
    guestSecret: secret,
  });
  const cancelled = await app.retrieveGuestAppointment({ secret });
  assert.equal(cancelled.status, "cancelled");
  assert.deepEqual(cancelled.actions, []);
  assert.equal((await reserved(app, shop.businessId)).some((row) => row.appointmentId === booked.appointmentId), false);
});

test("staff revoke and replace guest access without changing the reservation", async () => {
  const scenario = createScenarioApp();
  const { app } = scenario;
  const shop = await configureShop(app);
  const listed = await app.listAvailability({
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    localDate: "2026-12-14",
  });
  const start = listed.starts[0];
  assert.ok(start);
  const booked = await app.book({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start,
    customerName: "Casey Client",
    customerContact: "casey@example.test",
    idempotencyKey: "recover-book",
  });
  const secret = booked.guestSecret ?? "";
  const before = await reserved(app, shop.businessId);
  const revisionId = (await bookedServices(app, booked.appointmentId)).revision.id;
  const limited = await app.registerAccount({ login: "chair@example.test", password: "example-owner-pass" });
  await app.grantStaffAccess({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    userIdentityId: limited.userIdentityId,
    role: "staff",
    appointmentScope: "own_worker",
    workerId: shop.workerId,
  });
  await assert.rejects(
    () =>
      app.recoverGuestAccess({
        actorIdentityId: limited.userIdentityId,
        businessId: shop.businessId,
        appointmentId: booked.appointmentId,
        proofAccepted: true,
      }),
    denied,
  );
  await assert.rejects(
    () =>
      app.recoverGuestAccess({
        actorIdentityId: shop.actorIdentityId,
        businessId: shop.businessId,
        appointmentId: booked.appointmentId,
        proofAccepted: false,
      }),
    (error: unknown) => error instanceof ValidationError && error.message === "entitlement was not verified",
  );
  assert.equal((await app.retrieveGuestAppointment({ secret })).appointmentId, booked.appointmentId);
  assert.equal((await app.ports.store.listAppointmentAccess(booked.appointmentId)).filter((row) => !row.revokedAt).length, 1);
  const replaced = await app.recoverGuestAccess({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    appointmentId: booked.appointmentId,
    proofAccepted: true,
  });
  await assert.rejects(() => app.retrieveGuestAppointment({ secret }), denied);
  assert.equal((await app.retrieveGuestAppointment({ secret: replaced.secret })).appointmentId, booked.appointmentId);
  assert.deepEqual(await reserved(app, shop.businessId), before);
  assert.equal((await bookedServices(app, booked.appointmentId)).revision.id, revisionId);
  await app.revokeGuestAccess({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    appointmentId: booked.appointmentId,
  });
  await assert.rejects(() => app.retrieveGuestAppointment({ secret: replaced.secret }), denied);
  assert.deepEqual(await reserved(app, shop.businessId), before);
  assert.equal((await app.ports.store.getAppointment(booked.appointmentId))?.status, "confirmed");
  await assert.rejects(
    () =>
      app.revokeGuestAccess({
        actorIdentityId: limited.userIdentityId,
        businessId: shop.businessId,
        appointmentId: booked.appointmentId,
      }),
    denied,
  );
});

test("staff manage customers in one business and registered customers see only their history", async () => {
  const scenario = createScenarioApp();
  const { app } = scenario;
  const shop = await configureShop(app);
  const listed = await app.listAvailability({
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    localDate: "2026-12-14",
  });
  const start = listed.starts[0];
  const next = listed.starts[4];
  const third = listed.starts[8];
  assert.ok(start);
  assert.ok(next);
  assert.ok(third);
  const guest = await app.book({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start,
    customerName: "Casey Client",
    customerContact: "casey@example.test",
    idempotencyKey: "directory-guest",
  });
  const secret = guest.guestSecret ?? "";
  const customerId = (await bookedServices(app, guest.appointmentId)).appointment.customerId;
  const found = await app.searchCustomers({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    query: "CASEY",
  });
  assert.deepEqual(found, [{ id: customerId, name: "Casey Client", contact: "casey@example.test", linked: false }]);
  const limited = await app.registerAccount({ login: "chair@example.test", password: "example-owner-pass" });
  await app.grantStaffAccess({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    userIdentityId: limited.userIdentityId,
    role: "staff",
    appointmentScope: "own_worker",
    workerId: shop.workerId,
  });
  await assert.rejects(
    () => app.searchCustomers({ actorIdentityId: limited.userIdentityId, businessId: shop.businessId, query: "Casey" }),
    denied,
  );
  const otherOwner = await app.registerAccount({ login: "other-owner@example.test", password: "example-owner-pass" });
  const otherBusiness = await app.initializeBusiness({
    actorIdentityId: otherOwner.userIdentityId,
    name: "Other Cuts",
    timeZone: "America/New_York",
    currency: "USD",
    slotIntervalMinutes: 15,
    bookingHorizonDays: 60,
  });
  await app.ports.store.insertCustomer({
    id: "other-business-customer",
    businessId: otherBusiness.businessId,
    name: "Casey Client",
    contact: "casey@example.test",
    userIdentityId: undefined,
  });
  assert.equal(
    (await app.searchCustomers({ actorIdentityId: shop.actorIdentityId, businessId: shop.businessId, query: "casey@example.test" })).length,
    1,
  );
  const before = await reserved(app, shop.businessId);
  await app.correctCustomer({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    customerId,
    name: "Casey Client",
    contact: "corrected@example.test",
  });
  assert.equal((await app.ports.store.getCustomer(customerId))?.userIdentityId, undefined);
  assert.equal((await app.retrieveGuestAppointment({ secret })).customerContact, "corrected@example.test");
  assert.deepEqual(await reserved(app, shop.businessId), before);
  const customersBefore = (await app.searchCustomers({ actorIdentityId: shop.actorIdentityId, businessId: shop.businessId, query: "client" })).length;
  const selected = await app.book({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start: next,
    customerId,
    idempotencyKey: "directory-reuse",
    channel: "phone",
  });
  assert.equal((await bookedServices(app, selected.appointmentId)).appointment.customerId, customerId);
  assert.equal(
    (await app.searchCustomers({ actorIdentityId: shop.actorIdentityId, businessId: shop.businessId, query: "client" })).length,
    customersBefore,
  );
  const history = await app.listCustomerAppointments({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    customerId,
  });
  assert.deepEqual(history.map((row) => row.appointmentId), [guest.appointmentId, selected.appointmentId]);
  const registered = await app.registerAccount({ login: "casey@example.test", password: "example-owner-pass" });
  const mine = await app.book({
    actorIdentityId: registered.userIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start: third,
    customerName: "Casey Client",
    customerContact: "casey@example.test",
    idempotencyKey: "personal-book",
  });
  const personal = await app.listMyAppointments({ actorIdentityId: registered.userIdentityId, businessId: shop.businessId });
  assert.deepEqual(personal.map((row) => row.appointmentId), [mine.appointmentId]);
  assert.deepEqual(personal[0]?.actions, ["amend", "cancel"]);
  assert.equal(
    (await app.listMyAppointments({ actorIdentityId: registered.userIdentityId, businessId: otherBusiness.businessId })).length,
    0,
  );
  await assert.rejects(
    () => app.readAppointment({ actorIdentityId: registered.userIdentityId, businessId: shop.businessId, appointmentId: guest.appointmentId }),
    denied,
  );
  await assert.rejects(() => app.listMyAppointments({ actorIdentityId: "missing-person", businessId: shop.businessId }), denied);
  const ownView = await app.readAppointment({
    actorIdentityId: registered.userIdentityId,
    businessId: shop.businessId,
    appointmentId: mine.appointmentId,
  });
  assert.equal(ownView.customerId, (await bookedServices(app, mine.appointmentId)).appointment.customerId);
  scenario.at(third.toISOString());
  const started = await app.listMyAppointments({ actorIdentityId: registered.userIdentityId, businessId: shop.businessId });
  assert.deepEqual(started[0]?.actions, []);
  await assert.rejects(
    () =>
      app.cancel({
        actorIdentityId: registered.userIdentityId,
        businessId: shop.businessId,
        appointmentId: mine.appointmentId,
        idempotencyKey: "personal-too-late",
      }),
    (error: unknown) => error instanceof ValidationError && error.message === "appointment has started",
  );
  await assert.rejects(
    () =>
      app.recordOutcome({
        actorIdentityId: registered.userIdentityId,
        businessId: shop.businessId,
        appointmentId: mine.appointmentId,
        outcome: "completed",
        idempotencyKey: "customer-outcome",
      }),
    denied,
  );
});

test("linking a guest record requires verified entitlement and preserves appointments", async () => {
  const scenario = createScenarioApp();
  const { app } = scenario;
  const shop = await configureShop(app);
  const listed = await app.listAvailability({
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    localDate: "2026-12-14",
  });
  const start = listed.starts[0];
  const next = listed.starts[4];
  const third = listed.starts[8];
  assert.ok(start);
  assert.ok(next);
  assert.ok(third);
  const first = await app.book({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start,
    customerName: "Casey Client",
    customerContact: "casey@example.test",
    idempotencyKey: "link-first",
  });
  const secret = first.guestSecret ?? "";
  const customerId = (await bookedServices(app, first.appointmentId)).appointment.customerId;
  const second = await app.book({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start: next,
    customerId,
    idempotencyKey: "link-second",
    channel: "phone",
  });
  const sameContact = await app.book({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start: third,
    customerName: "Casey Client",
    customerContact: "casey@example.test",
    idempotencyKey: "link-other-record",
  });
  const otherCustomerId = (await bookedServices(app, sameContact.appointmentId)).appointment.customerId;
  const before = await reserved(app, shop.businessId);
  const revisionId = (await bookedServices(app, first.appointmentId)).revision.id;
  const claimant = await app.registerAccount({ login: "claimant@example.test", password: "example-owner-pass" });
  const rival = await app.registerAccount({ login: "rival@example.test", password: "example-owner-pass" });
  await assert.rejects(
    () =>
      app.linkGuestCustomer({
        actorIdentityId: claimant.userIdentityId,
        businessId: shop.businessId,
        customerId,
        proofAccepted: false,
      }),
    denied,
  );
  assert.equal((await app.ports.store.getCustomer(customerId))?.userIdentityId, undefined);
  assert.equal((await app.retrieveGuestAppointment({ secret })).appointmentId, first.appointmentId);
  await app.linkGuestCustomer({
    actorIdentityId: claimant.userIdentityId,
    businessId: shop.businessId,
    customerId,
    proofAccepted: true,
  });
  await app.linkGuestCustomer({
    actorIdentityId: claimant.userIdentityId,
    businessId: shop.businessId,
    customerId,
    proofAccepted: true,
  });
  assert.equal((await app.ports.store.getCustomer(customerId))?.userIdentityId, claimant.userIdentityId);
  assert.equal((await bookedServices(app, first.appointmentId)).appointment.customerId, customerId);
  assert.equal((await bookedServices(app, second.appointmentId)).appointment.customerId, customerId);
  assert.equal((await bookedServices(app, first.appointmentId)).revision.id, revisionId);
  assert.deepEqual(await reserved(app, shop.businessId), before);
  assert.equal((await app.ports.store.getCustomer(otherCustomerId))?.userIdentityId, undefined);
  const mine = await app.listMyAppointments({ actorIdentityId: claimant.userIdentityId, businessId: shop.businessId });
  assert.deepEqual(mine.map((row) => row.appointmentId), [first.appointmentId, second.appointmentId]);
  assert.equal((await app.retrieveGuestAppointment({ secret })).appointmentId, first.appointmentId);
  const secondSecret = second.guestSecret ?? "";
  assert.equal((await app.retrieveGuestAppointment({ secret: secondSecret })).appointmentId, second.appointmentId);
  await assert.rejects(
    () =>
      app.linkGuestCustomer({
        actorIdentityId: rival.userIdentityId,
        businessId: shop.businessId,
        customerId,
        proofAccepted: true,
      }),
    (error: unknown) => error instanceof ValidationError && error.message === "customer is already linked",
  );
  assert.equal((await app.ports.store.getCustomer(customerId))?.userIdentityId, claimant.userIdentityId);
  const fresh = await app.book({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start: listed.starts[12],
    customerName: "Pat Guest",
    customerContact: "pat@example.test",
    idempotencyKey: "staff-link",
  });
  const freshCustomerId = (await bookedServices(app, fresh.appointmentId)).appointment.customerId;
  await app.linkGuestCustomer({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    customerId: freshCustomerId,
    subjectIdentityId: rival.userIdentityId,
    proofAccepted: true,
  });
  assert.equal((await app.ports.store.getCustomer(freshCustomerId))?.userIdentityId, rival.userIdentityId);
  await assert.rejects(
    () =>
      app.linkGuestCustomer({
        actorIdentityId: shop.actorIdentityId,
        businessId: shop.businessId,
        customerId: freshCustomerId,
        subjectIdentityId: claimant.userIdentityId,
        proofAccepted: true,
      }),
    (error: unknown) => error instanceof ValidationError && error.message === "customer is already linked",
  );
  assert.equal((await app.ports.store.getCustomer(freshCustomerId))?.userIdentityId, rival.userIdentityId);
  assert.equal((await app.retrieveGuestAppointment({ secret: fresh.guestSecret ?? "" })).appointmentId, fresh.appointmentId);
  const chair = await app.registerAccount({ login: "chair-link@example.test", password: "example-owner-pass" });
  await app.grantStaffAccess({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    userIdentityId: chair.userIdentityId,
    role: "staff",
    appointmentScope: "own_worker",
    workerId: shop.workerId,
  });
  await assert.rejects(
    () =>
      app.linkGuestCustomer({
        actorIdentityId: chair.userIdentityId,
        businessId: shop.businessId,
        customerId: otherCustomerId,
        subjectIdentityId: claimant.userIdentityId,
        proofAccepted: true,
      }),
    denied,
  );
  assert.equal((await app.ports.store.getCustomer(otherCustomerId))?.userIdentityId, undefined);
});
