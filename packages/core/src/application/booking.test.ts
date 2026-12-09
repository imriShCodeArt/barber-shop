import assert from "node:assert/strict";
import { test } from "node:test";
import { DenialError, ValidationError } from "../errors.js";
import { bookedServices, configureShop, createTestApp } from "./test-support.js";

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

test("books sequential services using the terms in force at commitment", async () => {
  const app = createTestApp();
  const shop = await configureShop(app);
  const extra = await app.addService({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    name: "Beard",
    price: "10",
    durationSeconds: 900,
  });
  await app.assignWorkerService({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceId: extra.serviceId,
  });
  const serviceIds = [shop.serviceId, extra.serviceId];
  const { starts } = await app.listAvailability({
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds,
    localDate: "2026-12-14",
  });
  const start = starts[0];
  assert.ok(start);
  const quoted = await app.quote({ businessId: shop.businessId, workerId: shop.workerId, serviceIds, start });
  assert.equal(quoted.items[0]?.price, "25");
  assert.equal(quoted.end.getTime() - start.getTime(), 2_700_000);
  await app.updateService({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    serviceId: shop.serviceId,
    name: "Cut",
    price: "40",
    durationSeconds: 1800,
    active: true,
  });
  const booked = await app.book({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds,
    start,
    customerName: "Casey Client",
    customerContact: "casey@example.test",
    idempotencyKey: "sequential-1",
  });
  const view = await bookedServices(app, booked.appointmentId);
  assert.deepEqual(
    view.services.map((item) => item.agreedPrice),
    ["40", "10"],
  );
  assert.equal(view.services[0]?.agreedDurationSeconds, 1800);
  assert.equal(view.services[1]?.agreedDurationSeconds, 900);
  const occupancy = await app.ports.store.listOccupancy(shop.workerId);
  assert.equal(occupancy.length, 1);
  const [reservation] = occupancy;
  assert.ok(reservation);
  assert.equal(reservation.end.getTime() - start.getTime(), 2_700_000);
});

test("amendment appends a revision and cancellation releases capacity once", async () => {
  const app = createTestApp();
  const shop = await configureShop(app);
  const { starts } = await app.listAvailability({
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    localDate: "2026-12-14",
  });
  const start = starts[0];
  const taken = new Date(start!.getTime() + 2 * 60 * 60 * 1000);
  const moved = new Date(start!.getTime() + 3 * 60 * 60 * 1000);
  assert.ok(start);
  const first = await app.book({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start,
    customerName: "Casey Client",
    customerContact: "casey@example.test",
    idempotencyKey: "amend-book-1",
  });
  await app.book({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start: taken,
    customerName: "Riley Client",
    customerContact: "riley@example.test",
    idempotencyKey: "amend-book-2",
  });
  await app.updateService({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    serviceId: shop.serviceId,
    name: "Cut",
    price: "40",
    durationSeconds: 1800,
    active: true,
  });
  const original = await bookedServices(app, first.appointmentId);
  await assert.rejects(
    () =>
      app.amend({
        actorIdentityId: shop.actorIdentityId,
        businessId: shop.businessId,
        appointmentId: first.appointmentId,
        expectedRevisionId: original.revision.id,
        workerId: shop.workerId,
        serviceIds: [shop.serviceId],
        start: moved,
        accepted: false,
        idempotencyKey: "amend-reject",
      }),
    ValidationError,
  );
  await assert.rejects(
    () =>
      app.amend({
        actorIdentityId: shop.actorIdentityId,
        businessId: shop.businessId,
        appointmentId: first.appointmentId,
        expectedRevisionId: original.revision.id,
        workerId: shop.workerId,
        serviceIds: [shop.serviceId],
        start: taken,
        accepted: true,
        idempotencyKey: "amend-conflict",
      }),
    ValidationError,
  );
  assert.equal((await bookedServices(app, first.appointmentId)).revision.id, original.revision.id);
  assert.equal((await app.ports.store.listOccupancy(shop.workerId)).some((row) => row.start.getTime() === start.getTime()), true);

  const amended = await app.amend({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    appointmentId: first.appointmentId,
    expectedRevisionId: original.revision.id,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start: moved,
    accepted: true,
    idempotencyKey: "amend-ok",
  });
  const next = await bookedServices(app, first.appointmentId);
  assert.equal(next.revision.id, amended.revisionId);
  assert.equal(next.revision.revisionNumber, 2);
  assert.equal(next.services[0]?.agreedPrice, "25");
  assert.equal(next.appointment.customerId, original.appointment.customerId);
  assert.equal((await app.ports.store.getRevision(original.revision.id))?.scheduledStart.getTime(), start.getTime());
  const repeated = await app.amend({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    appointmentId: first.appointmentId,
    expectedRevisionId: original.revision.id,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start: moved,
    accepted: true,
    idempotencyKey: "amend-ok",
  });
  assert.equal(repeated.revisionId, amended.revisionId);
  await assert.rejects(
    () =>
      app.amend({
        actorIdentityId: shop.actorIdentityId,
        businessId: shop.businessId,
        appointmentId: first.appointmentId,
        expectedRevisionId: original.revision.id,
        workerId: shop.workerId,
        serviceIds: [shop.serviceId],
        start: new Date(moved.getTime() + 60 * 60 * 1000),
        accepted: true,
        idempotencyKey: "amend-stale",
      }),
    (error: unknown) => error instanceof ValidationError && error.message === "stale revision",
  );

  await app.cancel({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    appointmentId: first.appointmentId,
    idempotencyKey: "cancel-1",
  });
  assert.equal((await app.ports.store.getAppointment(first.appointmentId))?.status, "cancelled");
  assert.equal((await app.ports.store.listOccupancy(shop.workerId)).some((row) => row.start.getTime() === moved.getTime()), false);
  assert.equal((await app.ports.store.listOccupancy(shop.workerId)).length, 1);
  await app.cancel({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    appointmentId: first.appointmentId,
    idempotencyKey: "cancel-2",
  });
  assert.ok(await app.ports.store.getRevision(original.revision.id));
  assert.ok(await app.ports.store.getRevision(amended.revisionId));
  await assert.rejects(
    () =>
      app.amend({
        actorIdentityId: shop.actorIdentityId,
        businessId: shop.businessId,
        appointmentId: first.appointmentId,
        expectedRevisionId: amended.revisionId,
        workerId: shop.workerId,
        serviceIds: [shop.serviceId],
        start: moved,
        accepted: true,
        idempotencyKey: "amend-after-cancel",
      }),
    ValidationError,
  );
  assert.equal((await app.ports.store.getAppointment(first.appointmentId))?.status, "cancelled");
});

test("manual bookings keep their channel and only an immediate walk-in may start now", async () => {
  const now = "2026-12-08T12:07:00.000Z";
  const app = createTestApp(now);
  const shop = await configureShop(app);
  await app.setWeeklyHours({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    weekday: 2,
    startLocal: "07:00",
    endLocal: "12:00",
  });
  const past = new Date("2026-12-07T15:00:00.000Z");
  await assert.rejects(
    () =>
      app.book({
        actorIdentityId: shop.actorIdentityId,
        businessId: shop.businessId,
        workerId: shop.workerId,
        serviceIds: [shop.serviceId],
        start: past,
        customerName: "Casey Client",
        customerContact: "casey@example.test",
        idempotencyKey: "phone-past",
        channel: "phone",
      }),
    ValidationError,
  );
  const walked = await app.book({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start: past,
    customerName: "Casey Client",
    customerContact: "casey@example.test",
    idempotencyKey: "walk-now",
    channel: "walk_in",
    immediate: true,
  });
  const view = await bookedServices(app, walked.appointmentId);
  assert.equal(view.appointment.channel, "walk_in");
  assert.equal(view.revision.scheduledStart.toISOString(), now);
  const registered = await app.registerAccount({ login: "walker@example.test", password: "example-owner-pass" });
  await assert.rejects(
    () =>
      app.book({
        actorIdentityId: registered.userIdentityId,
        businessId: shop.businessId,
        workerId: shop.workerId,
        serviceIds: [shop.serviceId],
        customerName: "Walker",
        customerContact: "walker@example.test",
        idempotencyKey: "customer-walk",
        channel: "walk_in",
        immediate: true,
      }),
    DenialError,
  );
});

test("a registered booking reuses an owned linked customer and does not match an unlinked contact", async () => {
  const app = createTestApp();
  const shop = await configureShop(app);
  const registered = await app.registerAccount({ login: "casey@example.test", password: "example-owner-pass" });
  const { starts } = await app.listAvailability({
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    localDate: "2026-12-14",
  });
  const start = starts[0];
  const second = starts[2];
  assert.ok(start);
  assert.ok(second);
  const guest = await app.book({
    actorIdentityId: shop.actorIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start,
    customerName: "Casey Client",
    customerContact: "casey@example.test",
    idempotencyKey: "guest-same-contact",
  });
  const own = await app.book({
    actorIdentityId: registered.userIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start: second,
    customerName: "Casey Client",
    customerContact: "casey@example.test",
    idempotencyKey: "linked-book",
  });
  const guestView = await bookedServices(app, guest.appointmentId);
  const ownView = await bookedServices(app, own.appointmentId);
  assert.notEqual(guestView.appointment.customerId, ownView.appointment.customerId);
  assert.equal((await app.ports.store.getCustomer(guestView.appointment.customerId))?.userIdentityId, undefined);
  assert.equal((await app.ports.store.getCustomer(ownView.appointment.customerId))?.userIdentityId, registered.userIdentityId);
  const again = await app.book({
    actorIdentityId: registered.userIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start: starts[4],
    idempotencyKey: "linked-again",
  });
  assert.equal((await bookedServices(app, again.appointmentId)).appointment.customerId, ownView.appointment.customerId);
  await assert.rejects(
    () =>
      app.book({
        actorIdentityId: registered.userIdentityId,
        businessId: shop.businessId,
        workerId: shop.workerId,
        serviceIds: [shop.serviceId],
        start: starts[6],
        customerId: guestView.appointment.customerId,
        idempotencyKey: "linked-steal",
      }),
    DenialError,
  );
  const other = await app.ports.store.insertCustomer({
    id: "second-linked",
    businessId: shop.businessId,
    name: "Casey Other",
    contact: "other@example.test",
    userIdentityId: registered.userIdentityId,
  });
  void other;
  await assert.rejects(
    () =>
      app.book({
        actorIdentityId: registered.userIdentityId,
        businessId: shop.businessId,
        workerId: shop.workerId,
        serviceIds: [shop.serviceId],
        start: starts[8],
        customerName: "Casey Client",
        customerContact: "casey@example.test",
        idempotencyKey: "linked-ambiguous",
      }),
    (error: unknown) => error instanceof ValidationError && error.message === "select a customer",
  );
  const selected = await app.book({
    actorIdentityId: registered.userIdentityId,
    businessId: shop.businessId,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start: starts[8],
    customerId: ownView.appointment.customerId,
    idempotencyKey: "linked-selected",
  });
  assert.equal((await bookedServices(app, selected.appointmentId)).appointment.customerId, ownView.appointment.customerId);
  const amended = await app.amend({
    actorIdentityId: registered.userIdentityId,
    businessId: shop.businessId,
    appointmentId: own.appointmentId,
    expectedRevisionId: ownView.revision.id,
    workerId: shop.workerId,
    serviceIds: [shop.serviceId],
    start: starts[10]!,
    accepted: true,
    idempotencyKey: "linked-amend",
  });
  assert.equal((await bookedServices(app, amended.appointmentId)).appointment.customerId, ownView.appointment.customerId);
});
