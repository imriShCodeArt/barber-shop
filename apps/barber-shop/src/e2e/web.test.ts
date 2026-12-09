import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import { FixedClock, migrate, openTestSchema, testDatabaseUrl } from "@barber-shop/adapters";
import { createBarberShopRuntime } from "../index.js";
import { readPublicCatalog } from "../web/catalog.js";
import { createSite } from "../web/site.js";

const databaseUrl = testDatabaseUrl();
const origin = "http://127.0.0.1:3000";

test("the web app quotes, books, amends and cancels a guest visit; staff and registered access stay scoped", { skip: !databaseUrl }, async (t) => {
  assert.ok(databaseUrl);
  const db = await openTestSchema(databaseUrl);
  t.after(() => db.close());
  await migrate(db.pool);
  const clock = new FixedClock(new Date("2026-12-08T12:00:00Z"));
  const { app } = createBarberShopRuntime(databaseUrl, { pool: db.pool, clock });
  const password = "example-test-password";
  const { userIdentityId: actorIdentityId } = await app.registerAccount({ login: "owner@example.test", password });
  const { businessId } = await app.initializeBusiness({
    actorIdentityId, name: "Example <Cuts>", timeZone: "America/New_York",
    currency: "USD", slotIntervalMinutes: 15, bookingHorizonDays: 60,
  });
  const owner = { actorIdentityId, businessId };
  const { workerId } = await app.addWorker({ ...owner, displayName: "Alex" });
  const { serviceId } = await app.addService({ ...owner, name: "Cut", price: "25", durationSeconds: 1800 });
  await app.assignWorkerService({ ...owner, workerId, serviceId });
  await app.setWeeklyHours({ ...owner, workerId, weekday: 1, startLocal: "09:00", endLocal: "17:00" });

  const server = await createSite({ app, businessId, origin, signingKey: randomBytes(32),
    catalog: () => readPublicCatalog(db.pool, businessId) });
  t.after(() => new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}`;

  function get(path: string, cookie = "", language = "en-US") {
    return fetch(base + path, { headers: { Cookie: cookie, "Accept-Language": language }, redirect: "manual" });
  }
  function submit(path: string, fields: Record<string, string>, cookie = "", source = origin) {
    return fetch(base + path, { method: "POST", body: new URLSearchParams(fields),
      headers: { Origin: source, Cookie: cookie }, redirect: "manual" });
  }
  function session(response: Response) {
    const cookie = response.headers.getSetCookie()[0]?.split(";")[0];
    assert.ok(cookie);
    return cookie;
  }
  function location(response: Response) {
    const path = response.headers.get("location");
    assert.ok(path);
    return path;
  }
  async function review(start: string, cookie = "", appointment?: string) {
    const response = await submit("/review", { worker: workerId, service: serviceId, start,
      ...(appointment ? { appointment } : {}) }, cookie);
    assert.equal(response.status, 200);
    const token = (await response.text()).match(/name="confirmation" value="([^"]+)"/)?.[1];
    assert.ok(token);
    return token;
  }

  const home = await get("/");
  assert.equal(home.status, 200);
  const markup = await home.text();
  assert.match(markup, /<html lang="en">/);
  assert.match(markup, /Example &lt;Cuts&gt;/);
  assert.match(markup, /Skip to content/);
  assert.match(markup, /name="viewport"/);
  assert.equal(home.headers.get("referrer-policy"), "same-origin");
  assert.equal((await submit("/slots", {}, "", "https://another.example.test")).status, 403);
  assert.equal((await get("/staff")).status, 403);

  const slots = await submit("/slots", { worker: workerId, service: serviceId, date: "2026-12-14" });
  assert.equal(slots.status, 200);
  assert.match(await slots.text(), /2026-12-14T14:00:00\.000Z/);
  const first = "2026-12-14T14:00:00.000Z";
  const later = "2026-12-14T15:00:00.000Z";
  const stale = await review(first);
  await app.updateService({ ...owner, serviceId, name: "Cut", price: "30", durationSeconds: 1800, active: true });
  const contact = { name: "Casey Guest", contact: "casey@example.test" };
  const conflict = await submit("/confirm", { confirmation: stale, ...contact });
  assert.equal(conflict.status, 409);
  assert.match(await conflict.text(), /terms have changed/);
  assert.equal(await app.ports.store.countAppointments(businessId), 0);

  const confirmation = await review(first);
  const booked = await submit("/confirm", { confirmation, ...contact });
  assert.equal(booked.status, 303);
  const guest = session(booked);
  const detail = location(booked);
  const replay = await submit("/confirm", { confirmation, ...contact });
  assert.equal(location(replay), detail);
  assert.equal(await app.ports.store.countAppointments(businessId), 1);
  assert.equal((await get(detail)).status, 403);
  const localized = await get(detail, guest, "de-DE");
  assert.equal(localized.status, 200);
  assert.equal(localized.headers.get("cache-control"), "no-store");
  const guestView = await localized.text();
  assert.match(guestView, /30,00/);
  const secret = guestView.match(/<code>([a-z0-9]{64})<\/code>/)?.[1];
  assert.ok(secret);
  const lookup = await submit("/manage", { secret });
  assert.equal(location(lookup), detail);
  assert.ok(!location(lookup).includes(secret));
  assert.equal((await submit("/review", { worker: workerId, service: serviceId, start: first })).status, 409);

  const appointment = new URL(detail, base).searchParams.get("id");
  assert.ok(appointment);
  const amendment = await review(later, guest, appointment);
  assert.equal(location(await submit("/confirm", { confirmation: amendment }, guest)), detail);
  assert.equal((await app.retrieveGuestAppointment({ secret })).start.toISOString(), later);
  assert.equal(location(await submit("/cancel", { appointment, confirm: "yes" }, guest)), detail);
  assert.equal((await app.retrieveGuestAppointment({ secret })).status, "cancelled");
  assert.equal((await app.ports.store.listOccupancy(workerId)).length, 0);

  const registered = await submit("/register", { login: "customer@example.test", password });
  assert.equal(registered.status, 303);
  const customer = session(registered);
  assert.doesNotMatch(await (await get("/mine", customer)).text(), /href="\/staff"/);
  assert.equal((await get("/staff", customer)).status, 403);
  assert.equal((await get(detail, customer)).status, 403);
  const customerBooked = await submit("/confirm", { confirmation: await review(first, customer), ...contact }, customer);
  assert.equal(customerBooked.status, 303);
  assert.match(await (await get("/mine", customer)).text(), /Appointment details/);

  const staffLogin = await submit("/sign-in", { login: "owner@example.test", password });
  assert.equal(location(staffLogin), "/staff");
  const staff = session(staffLogin);
  const response = await get("/staff?from=2026-12-14&to=2026-12-14", staff);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /Book for a customer/);
  assert.match(await (await get("/staff/book", staff)).text(), /Manual booking/);
  const served = new URL(location(customerBooked), base).searchParams.get("id");
  assert.ok(served);
  clock.set(new Date(first));
  assert.equal((await submit("/staff/action", { action: "outcome", id: served, outcome: "completed" }, customer)).status, 403);
  assert.equal((await submit("/staff/action", { action: "outcome", id: served, outcome: "completed" }, staff)).status, 200);
  assert.equal((await app.readAppointment({ ...owner, appointmentId: served })).status, "completed");

  clock.set(new Date(later));
  const manual = await submit("/review", { worker: workerId, service: serviceId, channel: "walk_in", immediate: "yes" }, staff);
  assert.equal(manual.status, 200);
  const walkIn = (await manual.text()).match(/name="confirmation" value="([^"]+)"/)?.[1];
  assert.ok(walkIn);
  clock.set(new Date(+new Date(later) + 60_000));
  const recorded = await submit("/confirm", { confirmation: walkIn, ...contact }, staff);
  assert.equal(recorded.status, 200);
  assert.match(await recorded.text(), /Deliver this private booking code/);
  const day = await app.listAppointments({ ...owner, fromLocalDate: "2026-12-14", toLocalDate: "2026-12-14" });
  assert.equal(day.find((item) => item.channel === "walk_in")?.start.toISOString(), clock.now().toISOString());

  const recovery = await app.requestAccountRecovery({ login: "customer@example.test" });
  assert.ok(recovery);
  assert.equal((await submit("/reset-password", {
    login: "customer@example.test", password: "example-new-password", secret: recovery.secret,
  })).status, 303);
  assert.equal((await get("/mine", customer)).status, 403);
});

test("the owner configures an empty shop, previews it, and finds the first guest booking in Appointments", { skip: !databaseUrl }, async (t) => {
  assert.ok(databaseUrl);
  const db = await openTestSchema(databaseUrl);
  t.after(() => db.close());
  await migrate(db.pool);
  const { app } = createBarberShopRuntime(databaseUrl, { pool: db.pool, clock: new FixedClock(new Date("2026-12-08T12:00:00Z")) });
  const login = { login: "example-owner@example.test", password: "example-test-password" };
  const { userIdentityId: actorIdentityId } = await app.registerAccount(login);
  const { businessId } = await app.initializeBusiness({
    actorIdentityId, name: "Test Shop", timeZone: "America/New_York", currency: "USD",
    slotIntervalMinutes: 15, bookingHorizonDays: 60,
  });
  const server = await createSite({ app, businessId, origin, signingKey: randomBytes(32),
    catalog: () => readPublicCatalog(db.pool, businessId) });
  t.after(() => new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}`;

  const get = (path: string, cookie = "") => fetch(base + path, { headers: { Cookie: cookie } });
  const submit = (path: string, fields: Record<string, string>, cookie = "") => fetch(base + path, {
    method: "POST", body: new URLSearchParams(fields), headers: { Cookie: cookie, Origin: origin }, redirect: "manual",
  });
  const saved = (response: Response) => {
    assert.equal(response.status, 303);
    const target = response.headers.get("location");
    assert.ok(target);
    return target;
  };
  const fieldValue = (markup: string, pattern: RegExp) => {
    const value = markup.match(pattern)?.[1];
    assert.ok(value, `Expected ${pattern} in page`);
    return value;
  };

  assert.match(await (await get("/")).text(), /bookings aren’t open yet/);
  const signedIn = await submit("/sign-in", login);
  assert.equal(saved(signedIn), "/staff");
  const staff = signedIn.headers.getSetCookie()[0]?.split(";")[0];
  assert.ok(staff);
  const setup = async (label: RegExp) => assert.match(await (await get("/staff", staff)).text(), label);
  await setup(/Next: Add yourself or a barber/);
  assert.equal(saved(await submit("/staff/action", { action: "add-worker", name: "Alex" }, staff)), "/staff");
  await setup(/Next: Add a service/);
  assert.equal(saved(await submit("/staff/action", { action: "add-service", name: "Cut", price: "25", "duration-minutes": "30" }, staff)), "/staff");
  await setup(/Next: Assign the service/);
  const services = await (await get("/staff/services#assign", staff)).text();
  const worker = fieldValue(services, /<option value="([^"]+)" selected>Alex/);
  const service = fieldValue(services, /<option value="([^"]+)" selected>Cut/);
  const workerLogin = { login: "example-barber@example.test", password: "example-test-password" };
  const { userIdentityId: barberIdentity } = await app.registerAccount(workerLogin);
  await app.grantStaffAccess({ actorIdentityId, businessId, userIdentityId: barberIdentity, role: "staff",
    appointmentScope: "own_worker", workerId: worker });
  const signedInBarber = await submit("/sign-in", workerLogin);
  assert.equal(saved(signedInBarber), "/staff");
  const barber = signedInBarber.headers.getSetCookie()[0]?.split(";")[0];
  assert.ok(barber);
  const barberToday = await (await get("/staff", barber)).text();
  assert.doesNotMatch(barberToday, /href="\/staff\/(?:hours|services|settings)/);
  assert.equal((await get("/staff/hours", barber)).status, 403);
  assert.equal(saved(await submit("/staff/action", { action: "assign-service", worker, service }, staff)), "/staff");
  await setup(/Next: Set working hours/);

  const date = "2026-12-14";
  const week = { worker, date, weekday: "1", editor: "weekly", task: "save",
    "work-start": "09:00", "work-end": "17:00", "break-start": "12:00", "break-end": "13:00" };
  assert.equal((await submit("/staff/hours", week)).status, 403);
  const hoursPath = saved(await submit("/staff/hours", week, staff));
  const hours = await (await get(hoursPath, staff)).text();
  assert.match(hours, /Hours saved/);
  assert.match(hours, /12:00–13:00 \(break\)/);
  const copy = await (await get(`/staff/hours?worker=${worker}&weekday=2&copy-from=1`, staff)).text();
  assert.match(copy, /Showing Monday’s hours/);
  assert.equal((await app.ports.store.listWorkingHours(worker)).some((row) => row.weekday === 2), false);
  assert.match(saved(await submit("/staff/hours", { ...week, weekday: "2" }, staff)), /weekday=2/);
  assert.doesNotMatch(await (await get("/staff", staff)).text(), /Get ready for your first booking/);

  const menu = await (await get("/")).text();
  assert.match(menu, /Cut — \$25\.00 · 30 min/);
  const picker = await (await get(`/booking?service=${service}`)).text();
  assert.match(picker, /selected>Alex<\/option>/);
  const request = { worker, service, date };
  const noTimes = await (await submit("/slots", { ...request, date: "2026-12-13" })).text();
  assert.match(noTimes, /Look for times in the next 7 days/);
  assert.match(await (await submit("/slots", { ...request, date: "2026-12-13", next: "1" })).text(), /next date with available times/);
  const available = await (await submit("/slots", request)).text();
  const start = "2026-12-14T14:00:00.000Z";
  assert.match(available, new RegExp(start));
  assert.doesNotMatch(available, /2026-12-14T17:00:00\.000Z/);

  assert.match(await (await get("/?preview=1", staff)).text(), /Customer preview/);
  const review = { worker, service, start };
  const preview = await (await submit("/review", { ...review, preview: "1" }, staff)).text();
  assert.match(preview, /No booking was made/);
  assert.doesNotMatch(preview, /name="confirmation"/);
  assert.equal(await app.ports.store.countAppointments(businessId), 0);

  const actual = await (await submit("/review", review)).text();
  const confirmation = fieldValue(actual, /name="confirmation" value="([^"]+)"/);
  const appointment = saved(await submit("/confirm", { confirmation, name: "Test Customer", contact: "guest@example.test" }));
  const schedule = await (await get(`/staff/appointments?from=${date}&to=${date}`, staff)).text();
  assert.match(schedule, /Test Customer/);
  assert.ok(schedule.includes(appointment));

  const blocked = await submit("/staff/hours", { ...week, "work-start": "10:00" }, staff);
  assert.equal(blocked.status, 409);
  const error = await blocked.text();
  assert.match(error, /Hours weren’t changed/);
  assert.ok(error.includes(appointment));
  assert.match(await (await get(hoursPath, staff)).text(), /09:00–17:00/);
  const dayOff = { worker, date, weekday: "1", editor: "date", task: "off", disruption: "yes" };
  const exception = saved(await submit("/staff/hours", dayOff, staff));
  assert.match(await (await get(exception, staff)).text(), /Day off/);
  assert.match(await (await get("/staff", staff)).text(), /Appointments that need attention/);
  saved(await submit("/staff/hours", { ...dayOff, task: "clear" }, staff));
  assert.doesNotMatch(await (await get("/staff", staff)).text(), /Appointments that need attention/);
});
