import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import {
  DenialError, generateGuestSecret, hashGuestSecret, ValidationError,
  type ApplicationBoundary, type AppointmentDetails, type Quote,
} from "@barber-shop/core";
import { cookie, field, instant, optional, password, readForm, RequestError, setCookie, tokenCodec } from "./http.js";
import {
  appointmentSummary, escape, fieldLabel, form, formatters, hidden, options, page, quoteSummary, selection, styles, type Catalog,
} from "./views.js";
import { staffAction, staffPage } from "./staff.js";
import { bookingLink, bookingPicker, serviceMenu } from "./booking.js";
import { workingHours } from "./working-hours.js";

const staffTitles = new Map([
  ["/staff", "Today"], ["/staff/appointments", "Appointments"], ["/staff/book", "Book for a customer"],
  ["/staff/services", "Services & team"], ["/staff/customers", "Customers"], ["/staff/settings", "Settings"],
]);

type Options = {
  app: ApplicationBoundary;
  businessId: string;
  origin: string;
  signingKey: Buffer;
  catalog: () => Promise<Catalog>;
};

type Channel = "phone" | "walk_in" | "other";
type Selection = { workerId: string; serviceIds: string[]; appointmentId?: string; channel?: Channel; immediate?: boolean };
type Confirmation = {
  expires: number;
  requestToken: string;
  viewer: string;
  quote: Omit<Quote, "start" | "end"> & { start: string; end: string };
  revisionId?: string;
  appointmentId?: string;
  channel?: Channel;
  immediate?: boolean;
};

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const sessionCookie = "barber_session";
const guestCookie = "barber_pass";

function parseSelection(values: URLSearchParams): Selection {
  const workerId = field(values, "worker");
  const serviceIds = values.getAll("service").filter(Boolean);
  const appointmentId = optional(values, "appointment");
  const channel = optional(values, "channel");
  const immediate = optional(values, "immediate") === "yes";
  if (!uuid.test(workerId) || !serviceIds.length || serviceIds.some((id) => !uuid.test(id)) ||
    (appointmentId && !uuid.test(appointmentId)) ||
    (channel !== undefined && channel !== "phone" && channel !== "walk_in" && channel !== "other") ||
    (immediate && (channel !== "walk_in" || appointmentId !== undefined))) {
    throw new RequestError(400, "Choose a barber and at least one service.");
  }
  return { workerId, serviceIds, appointmentId, channel, immediate };
}

function selectionFields(choice: Selection): string {
  return hidden("worker", choice.workerId) + choice.serviceIds.map((id) => hidden("service", id)).join("") +
    (choice.appointmentId ? hidden("appointment", choice.appointmentId) : "") +
    (choice.channel ? hidden("channel", choice.channel) : "");
}

export async function createSite({ app, businessId, origin, signingKey, catalog }: Options) {
  const url = new URL(origin);
  if (url.origin !== origin || (url.protocol !== "https:" &&
    (url.protocol !== "http:" || !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)))) {
    throw new Error("BARBER_ORIGIN must be an HTTPS origin or a loopback HTTP origin.");
  }
  if (signingKey.length < 32) throw new Error("BARBER_SIGNING_KEY must contain at least 32 bytes.");
  const secure = url.protocol === "https:";
  await app.readBusiness(businessId);
  const confirmations = tokenCodec<Confirmation>(signingKey);

  function redirect(res: ServerResponse, target: string): void {
    res.writeHead(303, { Location: target }).end();
  }

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    for (const [name, value] of Object.entries({
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; style-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
      "Referrer-Policy": "same-origin",
      "X-Content-Type-Options": "nosniff",
    })) {
      res.setHeader(name, value);
    }

    const requestUrl = new URL(req.url ?? "/", origin);
    const path = requestUrl.pathname;
    if (path === "/styles.css" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "text/css; charset=utf-8" }).end(styles);
      return;
    }

    const { name, timeZone, currency, bookingHorizonDays } = await app.readBusiness(businessId);
    const session = cookie(req, sessionCookie);
    const actorIdentityId = session && uuid.test(session) ? await app.authenticatedIdentity(session) : undefined;
    const activeStaff = async (id: string) => {
      const access = await app.ports.store.findStaffAccess(businessId, id);
      return access && !access.revokedAt ? access : undefined;
    };
    const staffAccess = actorIdentityId ? await activeStaff(actorIdentityId) : undefined;
    let preview = Boolean(staffAccess && requestUrl.searchParams.get("preview") === "1");
    const guest = cookie(req, guestCookie);
    const guestSecret = guest && /^[A-Za-z0-9_-]{43,64}$/.test(guest) ? guest : undefined;
    const language = req.headers["accept-language"]?.split(/[;,]/u)[0];
    let locale = "en-US";
    if (language && /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8}){0,3}$/u.test(language)) {
      try {
        locale = Intl.DateTimeFormat.supportedLocalesOf([language])[0] ?? locale;
      } catch {
        // A malformed language preference must not prevent booking.
      }
    }
    const fmt = formatters(locale, timeZone);
    const dateAtShop = new Intl.DateTimeFormat("en-CA", { dateStyle: "short", timeZone });
    const today = dateAtShop.format(app.ports.clock.now());
    const horizon = new Date(`${today}T12:00:00.000Z`);
    horizon.setUTCDate(horizon.getUTCDate() + bookingHorizonDays);
    const lastDate = horizon.toISOString().slice(0, 10);
    const appointmentLink = (id: string) => `/appointment?id=${encodeURIComponent(id)}`;
    const viewerKey = (guest?: string) => guest ? `guest:${hashGuestSecret(guest)}` : actorIdentityId ?? "";
    let catalogResult: Promise<Catalog> | undefined;
    const getCatalog = () => (catalogResult ??= catalog());
    const menu = async () => ({ catalog: await getCatalog(), currency, fmt, preview });

    function render(title: string, content: string, status = 200): void {
      const banner = preview ? '<p class="notice">Customer preview. You can try the steps, but won’t create an appointment. To book as a guest, open the site in a private window.</p>' : "";
      res.writeHead(status, { "Content-Type": "text/html; charset=utf-8", "Content-Language": "en" })
        .end(page(name, title, banner + content, { signedIn: Boolean(actorIdentityId), staff: Boolean(staffAccess), path, preview }));
    }

    function requireActor(): string {
      if (!actorIdentityId) throw new DenialError();
      return actorIdentityId;
    }

    async function requireStaffActor(): Promise<string> {
      const actor = requireActor();
      if (!staffAccess) throw new DenialError();
      return actor;
    }

    async function showWorkingHours(post?: URLSearchParams) {
      if (!staffAccess) throw new DenialError();
      const actor = await requireStaffActor();
      const result = await workingHours(app, { actorIdentityId: actor, businessId, access: staffAccess,
        workers: (await getCatalog()).workers, timeZone, today, fmt }, requestUrl.searchParams, post);
      if (result.next) redirect(res, result.next);
      else render("Working hours", result.content ?? "", result.status);
    }

    async function accessAppointment(appointmentId: string): Promise<{ detail: AppointmentDetails; guestSecret?: string }> {
      if (!uuid.test(appointmentId)) throw new DenialError();
      if (actorIdentityId) {
        try {
          return { detail: await app.readAppointment({ actorIdentityId, businessId, appointmentId }) };
        } catch (error) {
          if (!(error instanceof DenialError) || !guestSecret) throw error;
        }
      }
      if (!guestSecret) throw new DenialError();
      const detail = await app.retrieveGuestAppointment({ secret: guestSecret });
      if (detail.businessId !== businessId || detail.appointmentId !== appointmentId) throw new DenialError();
      return { detail, guestSecret };
    }

    try {
      if (req.method === "GET") {
        const staffTitle = staffTitles.get(path);
        if (staffTitle) {
          if (!staffAccess) throw new DenialError();
          const actor = await requireStaffActor();
          const from = requestUrl.searchParams.get("from") ?? today;
          const to = requestUrl.searchParams.get("to") ?? from;
          const workerId = optional(requestUrl.searchParams, "worker");
          if (workerId && !uuid.test(workerId)) throw new RequestError(400, "Choose a barber.");
          render(staffTitle, await staffPage(app, staffAccess, path, { businessId, actorIdentityId: actor,
            from, to, workerId, today, lastDate, catalog: await getCatalog(), fmt, currency }));
          return;
        }
        switch (path) {
          case "/": {
            render("Book an appointment", `<p class="lead">Choose a service, find a time, and book in a few steps.</p>${serviceMenu(await menu())}`);
            return;
          }
          case "/booking": {
            const params = requestUrl.searchParams;
            const selected = params.getAll("service");
            const extra = params.get("extra") === "1";
            render("Book an appointment", extra || params.get("edit") === "1"
              ? serviceMenu(await menu(), selected, extra)
              : bookingPicker(await menu(), selected.filter(Boolean), today, lastDate, {
                workerId: optional(params, "worker"), date: optional(params, "date"),
              }));
            return;
          }
          case "/staff/hours":
            await showWorkingHours();
            return;
          case "/account":
            render("Your account", actorIdentityId ? `<p><a href="/mine">My appointments</a></p>
              <p>Your identity ID for verified staff assistance: <code>${escape(actorIdentityId)}</code></p>` : `
              <section><h2>Sign in</h2>${form("/sign-in", "Sign in", fieldLabel("Login", "login", "text", 'required autocomplete="username"') +
                fieldLabel("Password", "password", "password", 'required autocomplete="current-password"'))}</section>
              <section><h2>Create a customer account</h2>${form("/register", "Register", fieldLabel("Login", "login") +
                fieldLabel("Password (at least 8 characters)", "password", "password", 'required minlength="8" autocomplete="new-password"'))}</section>
              <section><h2>Reset a password</h2><p>Get a recovery code from the shop after verifying your identity.</p>
              ${form("/reset-password", "Reset password", fieldLabel("Login", "login") +
                fieldLabel("Recovery code", "secret", "password") +
                fieldLabel("New password", "password", "password", 'required minlength="8" autocomplete="new-password"'))}</section>`);
            return;
          case "/mine": {
            const details = await app.listMyAppointments({ businessId, actorIdentityId: requireActor() });
            render("My appointments", details.map((detail) => `<article>${appointmentSummary(detail, fmt)}
              <a href="${appointmentLink(detail.appointmentId)}">Appointment details</a></article>`).join("") || "<p>No appointments yet.</p>");
            return;
          }
          case "/manage":
            render("Manage a guest booking", `<p>Use the private code saved when you booked.</p>
              ${form("/manage", "Find my booking", fieldLabel("Booking code", "secret", "password"))}
              <p><a href="/account">Manage bookings through your account</a></p>`);
            return;
          case "/appointment": {
            const id = field(requestUrl.searchParams, "id");
            const access = await accessAppointment(id);
            const { detail } = access;
            render("Appointment details", `${appointmentSummary(detail, fmt)}
              ${access.guestSecret ? `<p>Save your private booking code: <code>${escape(access.guestSecret)}</code></p>` : ""}
              ${detail.actions.includes("amend") ? `<section><h2>Change appointment</h2>${selection(await catalog(), today, lastDate, {
                appointmentId: id, workerId: detail.workerId, serviceIds: detail.items.map((item) => item.serviceId),
                date: dateAtShop.format(detail.start),
              })}</section>` : ""}
              ${detail.actions.includes("cancel") ? `<section><h2>Cancel appointment</h2>
                ${form("/cancel", "Cancel appointment", hidden("appointment", id) +
                  '<label><span><input type="checkbox" required name="confirm" value="yes"> I want to cancel this appointment.</span></label>')}</section>` : ""}`);
            return;
          }
          default:
            throw new RequestError(404, "Page not found.");
        }
      }
      if (req.method !== "POST") throw new RequestError(405, "This operation requires a form submission.");
      const values = await readForm(req, origin);
      if (values.get("preview") === "1") {
        if (!staffAccess || (path !== "/slots" && path !== "/review")) throw new DenialError();
        preview = true;
      }
      switch (path) {
        case "/register":
        case "/sign-in": {
          const login = field(values, "login");
          const secret = password(values, "password");
          if (path === "/register") await app.registerAccount({ login, password: secret });
          const signedIn = await app.signIn({ login, password: secret });
          if (!signedIn) throw new RequestError(401, "Could not sign in with those details.");
          if (session && uuid.test(session)) await app.signOut({ sessionId: session });
          setCookie(res, sessionCookie, signedIn.sessionId, secure);
          redirect(res, await activeStaff(signedIn.userIdentityId) ? "/staff" : "/mine");
          return;
        }
        case "/sign-out":
          if (session && uuid.test(session)) await app.signOut({ sessionId: session });
          setCookie(res, sessionCookie, "", secure, true);
          setCookie(res, guestCookie, "", secure, true);
          redirect(res, "/");
          return;
        case "/reset-password":
          await app.completeAccountRecovery({ login: field(values, "login"), secret: field(values, "secret"), newPassword: password(values, "password") });
          redirect(res, "/account");
          return;
        case "/manage": {
          const secret = field(values, "secret");
          if (!/^[A-Za-z0-9_-]{43,64}$/.test(secret)) throw new DenialError();
          const detail = await app.retrieveGuestAppointment({ secret });
          if (detail.businessId !== businessId) throw new DenialError();
          setCookie(res, guestCookie, secret, secure);
          redirect(res, appointmentLink(detail.appointmentId));
          return;
        }
        case "/slots": {
          if (optional(values, "add-service") === "yes") {
            const appointmentId = optional(values, "appointment");
            if (appointmentId) await accessAppointment(appointmentId);
            const channel = optional(values, "channel");
            if (channel) await requireStaffActor();
            const available = await catalog();
            render("Choose services", selection(available, today, lastDate, {
              appointmentId, channel, workerId: optional(values, "worker"), date: optional(values, "date"),
              serviceIds: values.getAll("service").slice(0, available.services.length - 1), extraService: true,
            }));
            return;
          }
          const choice = parseSelection(values);
          let localDate = field(values, "date");
          if (!datePattern.test(localDate)) throw new RequestError(400, "Choose a date at the shop.");
          if (choice.channel) await requireStaffActor();
          const access = choice.appointmentId ? await accessAppointment(choice.appointmentId) : undefined;
          let { starts } = await app.listAvailability({ businessId, ...choice, localDate });
          const newPublicBooking = !choice.channel && !access;
          const requestedDate = localDate;
          const lookAhead = newPublicBooking && values.get("next") === "1";
          if (lookAhead && !starts.length) {
            const next = new Date(`${localDate}T12:00:00Z`);
            for (let i = 0; i < 7; i += 1) {
              next.setUTCDate(next.getUTCDate() + 1);
              const candidate = next.toISOString().slice(0, 10);
              if (candidate > lastDate) break;
              const availability = await app.listAvailability({ businessId, ...choice, localDate: candidate });
              if (availability.starts.length) {
                localDate = candidate;
                starts = availability.starts;
                break;
              }
            }
          }
          if (access && dateAtShop.format(access.detail.start) === localDate && !starts.some((value) => +value === +access.detail.start)) {
            starts.push(access.detail.start);
            starts.sort((a, b) => +a - +b);
          }
          render("Choose an appointment time", starts.length
            ? `<section><h2>Choose a time</h2>${localDate !== requestedDate ? '<p class="notice">Here’s the next date with available times.</p>' : ""}
              ${form("/review", "Review booking", selectionFields(choice) + (preview ? hidden("preview", "1") : "") +
              `<label>Start time (${escape(timeZone)})<select name="start" required>${starts.map((start) =>
                `<option value="${start.toISOString()}">${escape(fmt.date(start))}</option>`).join("")}</select></label>`)}
              ${newPublicBooking ? `<a href="${bookingLink(choice.serviceIds, preview, { worker: choice.workerId, date: localDate })}">Change barber or date</a>` : ""}</section>`
            : `<p role="status">${lookAhead ? "No times found in the next 7 days. Try a later date or a different barber." : "No times are available on this date. Try another date."}</p>` +
              (newPublicBooking ? bookingPicker(await menu(), choice.serviceIds, today, lastDate, { workerId: choice.workerId, date: requestedDate, noTimes: !lookAhead })
                : selection(await getCatalog(), today, lastDate, { ...choice, date: localDate })));
          return;
        }
        case "/review": {
          const choice = parseSelection(values);
          if (choice.channel) await requireStaffActor();
          const start = choice.immediate ? app.ports.clock.now() : instant(values, "start");
          const access = choice.appointmentId ? await accessAppointment(choice.appointmentId) : undefined;
          let quote: Quote;
          if (choice.immediate) {
            const terms = await app.readEffectiveTerms({ businessId, ...choice });
            quote = { businessId, workerId: choice.workerId, start, end: new Date(+start + terms.durationSeconds * 1000),
              currency: terms.currency, items: terms.items };
          } else if (access) {
            quote = await app.quoteAmendment({ actorIdentityId: actorIdentityId ?? "", businessId, ...choice, start,
              appointmentId: access.detail.appointmentId, expectedRevisionId: access.detail.revisionId, guestSecret: access.guestSecret })
          } else {
            quote = await app.quote({ businessId, ...choice, start });
          }
          if (preview) {
            render("Review your appointment", `<section>${quoteSummary(quote, await getCatalog(), fmt)}
              <p>This is where customers confirm the appointment. No booking was made.</p><a href="/staff">Return to Staff</a></section>`);
            return;
          }
          const token = confirmations.seal({
            quote: { ...quote, start: quote.start.toISOString(), end: quote.end.toISOString() },
            requestToken: generateGuestSecret(),
            expires: app.ports.clock.now().getTime() + 15 * 60_000,
            viewer: viewerKey(access?.guestSecret),
            revisionId: access?.detail.revisionId, appointmentId: access?.detail.appointmentId, channel: choice.channel,
            immediate: choice.immediate,
          });
          const linked = !access && !choice.channel && actorIdentityId
            ? await app.ports.store.listLinkedCustomers(businessId, actorIdentityId) : [];
          const customerFields = linked.length
            ? `<label>Customer record<select name="customer" required>${options(linked.map(({ id, name }) => ({ id, name })))}</select></label>`
            : fieldLabel("Customer name", "name") + fieldLabel("Contact (email or phone)", "contact") +
              (choice.channel ? fieldLabel("Existing customer ID (optional)", "customer", "text", "") : "");
          const available = await getCatalog();
          const barber = available.workers.find((worker) => worker.id === choice.workerId);
          render("Review your appointment", (choice.immediate ? "<p>The visit starts when you confirm. Times shown are estimates.</p>" : "") +
            (barber ? `<p>Barber: <strong>${escape(barber.name)}</strong></p>` : "") + quoteSummary(quote, available, fmt) +
            form("/confirm", access ? "Confirm changes" : "Confirm booking", hidden("confirmation", token) +
              (access ? "" : customerFields)));
          return;
        }
        case "/confirm": {
          const confirmation = confirmations.open(field(values, "confirmation", 8192));
          const { quote, appointmentId, revisionId, channel, immediate, requestToken, expires, viewer } = confirmation;
          if (app.ports.clock.now().getTime() >= expires || quote.businessId !== businessId) {
            throw new RequestError(409, "This confirmation expired. Choose a time again.");
          }
          const acceptedQuote = { ...quote, start: new Date(quote.start), end: new Date(quote.end) };
          const selection = { businessId, start: acceptedQuote.start, workerId: quote.workerId, serviceIds: quote.items.map((item) => item.serviceId) };
          if (appointmentId && revisionId) {
            const access = await accessAppointment(appointmentId);
            if (viewer !== viewerKey(access.guestSecret)) throw new DenialError();
            await app.amend({ ...selection, actorIdentityId: actorIdentityId ?? "", guestSecret: access.guestSecret,
              appointmentId, expectedRevisionId: revisionId, accepted: true, acceptedQuote, idempotencyKey: requestToken });
            redirect(res, appointmentLink(appointmentId));
            return;
          }
          if (viewer !== (actorIdentityId ?? "")) throw new DenialError();
          if (channel) await requireStaffActor();
          const customerId = actorIdentityId ? optional(values, "customer") : undefined;
          const customerName = customerId ? undefined : field(values, "name");
          const customerContact = customerId ? undefined : field(values, "contact");
          const booked = actorIdentityId
            ? await app.book({ ...selection, actorIdentityId, customerId, customerName, customerContact, channel, immediate, acceptedQuote, idempotencyKey: requestToken })
            : await app.bookGuest({ acceptedQuote, customerName: customerName ?? "", customerContact: customerContact ?? "", requestToken });
          if (channel && booked.guestSecret) {
            render("Booking confirmed", `<p>Deliver this private booking code to the customer: <code>${escape(booked.guestSecret)}</code></p>
              <p><a href="${appointmentLink(booked.appointmentId)}">Appointment details</a></p>`);
            return;
          }
          if (booked.guestSecret) setCookie(res, guestCookie, booked.guestSecret, secure);
          redirect(res, appointmentLink(booked.appointmentId));
          return;
        }
        case "/cancel": {
          const id = field(values, "appointment");
          if (field(values, "confirm") !== "yes") throw new RequestError(400, "Confirm that you want to cancel.");
          const access = await accessAppointment(id);
          await app.cancel({ businessId, actorIdentityId: actorIdentityId ?? "", guestSecret: access.guestSecret,
            appointmentId: id, idempotencyKey: generateGuestSecret() });
          redirect(res, appointmentLink(id));
          return;
        }
        case "/staff/hours":
          await showWorkingHours(values);
          return;
        case "/staff/action": {
          const result = await staffAction(app, { businessId, actorIdentityId: await requireStaffActor() }, values);
          if (result.next) redirect(res, result.next);
          else render(result.title, result.content);
          return;
        }
        default:
          throw new RequestError(404, "Page not found.");
      }
    } catch (error) {
      if (error instanceof DenialError) {
        render("Access denied", '<p role="alert">This appointment or staff function is not available to you.</p>', 403);
      } else if (error instanceof ValidationError || error instanceof RequestError) {
        const status = error instanceof RequestError ? error.status : 409;
        const back = path.startsWith("/staff") ? "/staff" : path === "/sign-in" || path === "/reset-password" ? "/account" : preview ? "/?preview=1" : "/";
        render("Please review", `<p role="alert">${escape(error.message)}</p><p><a href="${back}">Start again</a></p>`, status);
      } else {
        render("Service unavailable", '<p role="alert">Unable to complete the request. Try again later.</p>', 500);
      }
    }
  }

  return createServer((req, res) => {
    void handle(req, res).catch(() => {
      if (!res.headersSent) res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Service unavailable.");
    });
  });
}
