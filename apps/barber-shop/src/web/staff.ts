import { DenialError, generateGuestSecret, type ApplicationBoundary, type StaffAccessRecord } from "@barber-shop/core";
import { field, instant, optional, RequestError } from "./http.js";
import { appointmentSummary, escape, fieldLabel, form, hidden, options, type Catalog, type formatters } from "./views.js";
import { canConfigure, setupChecklist, staffNav } from "./workspace.js";

export type Staff = { businessId: string; actorIdentityId: string };
type Result = { title: string; content: string; next?: string };
type FormField = [label: string, name: string, type?: string, attributes?: string];

export const staffForm = (action: string, label: string, fields: FormField[], extra = "") => form(
  "/staff/action", label, hidden("action", action) + fields.map((args) => fieldLabel(...args)).join("") + extra,
);
const check = (name: string, label: string, necessary = false) =>
  `<label><span><input type="checkbox" name="${name}" value="yes"${necessary ? " required" : ""}> ${label}</span></label>`;
const select = (name: string, label: string, items: { id: string; name: string }[]) =>
  `<label>${label}<select name="${name}" required><option value="">Choose one</option>${options(items, items.length === 1 ? items[0]?.id : undefined)}</select></label>`;
const oneOf = <T extends string>(value: string, allowed: readonly T[]): T => {
  const found = allowed.find((member) => member === value);
  if (!found) throw new RequestError(400, "Choose a supported value.");
  return found;
};
const worker: FormField = ["Worker ID", "worker"];
const service: FormField = ["Service ID", "service"];
const name: FormField = ["Name", "name"];
const price: FormField = ["Price", "price", "number", 'required min="0" step="0.01"'];
const duration: FormField = ["Duration in seconds", "duration", "number", 'required min="1"'];
const role: FormField = ["Role (owner or staff)", "role"];
const appointmentLink = (id: string) => `/appointment?id=${encodeURIComponent(id)}`;

export async function staffPage(app: ApplicationBoundary, access: StaffAccessRecord, path: string, input: Staff & {
  from: string; to: string; workerId?: string; today: string; lastDate: string; catalog: Catalog; fmt: ReturnType<typeof formatters>;
  currency: string;
}): Promise<string> {
  const { from, to, today, lastDate, catalog, fmt } = input;
  const nav = staffNav(access, path);
  const services = Array.from({ length: 3 }, (_, i) =>
    `<label>Service ${i + 1}${i ? " (optional)" : ""}<select name="service" ${i ? "" : "required"}>
      <option value="">Choose a service</option>${options(catalog.services)}</select></label>`).join("");
  const workers = access.appointmentScope === "own_worker" ? catalog.workers.filter((row) => row.id === access.workerId) : catalog.workers;
  const channels = [{ id: "phone", name: "Phone" }, { id: "walk_in", name: "Walk-in" }, { id: "other", name: "Other" }];

  if (path === "/staff" || path === "/staff/appointments") {
    const appointments = await app.listAppointments({ ...input, fromLocalDate: from, toLocalDate: to });
    const affected = await app.listAffectedAppointments(input);
    return `${nav}${path === "/staff" ? `
    <p class="actions"><a class="button-link primary" href="/staff/book">Book for a customer</a>
    ${canConfigure(access) ? '<a class="button-link" href="/staff/hours#date-exception">Block time</a>' : ""}
    <a class="button-link" href="/?preview=1">Preview customer booking</a></p>
    ${canConfigure(access) ? await setupChecklist(app, catalog, today, lastDate) : ""}` : ""}
    <section><h2>${path === "/staff" && from === today && to === today ? "Today’s appointments" : "Appointment list"}</h2>
    ${path === "/staff/appointments" ? `<form method="get" action="/staff/appointments"><label>From <input type="date" name="from" value="${escape(from)}" required></label>
      <label>To <input type="date" name="to" value="${escape(to)}" required></label>
      <label>Filter by barber<select name="worker"><option value="">All permitted appointments</option>
        ${options(workers, input.workerId)}</select></label><button>Show appointments</button></form>` : ""}
    ${appointments.map((detail) => `<article><h3>${escape(detail.customerName)}</h3>${appointmentSummary(detail, fmt)}
      <a href="${appointmentLink(detail.appointmentId)}">Appointment details</a>
      ${detail.actions.includes("record_outcome") ? staffForm("outcome", "Record outcome", [["Reason if unserved", "reason", "text", ""]],
        hidden("id", detail.appointmentId) + select("outcome", "Outcome", [
          { id: "completed", name: "Completed" }, { id: "no_show", name: "No-show" }, { id: "unserved", name: "Unserved" },
        ])) : ""}</article>`).join("") || "<p>No appointments in this date range.</p>"}</section>
    ${affected.length ? `<section><h2>Appointments that need attention</h2><ul>${affected.map((row) => `<li>
      <a href="${appointmentLink(row.appointmentId)}">${escape(fmt.date(row.start))}</a></li>`).join("")}</ul></section>` : ""}`;
  }
  if (path === "/staff/book") return `${nav}<section><h2>Manual booking</h2>${form("/slots", "Find times", services + select("worker", "Barber", workers) +
      select("channel", "Booking channel", channels) + fieldLabel("Date at the shop", "date", "date",
        `required min="${today}" max="${lastDate}" value="${today}"`),
      catalog.services.length > 3 ? '<button name="add-service" value="yes">Add another service</button>' : "")}
      <details><summary>Start a walk-in now</summary>${form("/review", "Review immediate walk-in",
        hidden("immediate", "yes") + hidden("channel", "walk_in") + services + select("worker", "Barber", workers))}</details></section>`;
  if (!canConfigure(access)) throw new DenialError();
  if (path === "/staff/customers") return `${nav}<section><h2>Find a customer</h2>
      ${staffForm("search", "Search customers", [["Name or contact", "query"]])}
      ${staffForm("correct", "Correct contact", [["Customer ID", "id"], name, ["Contact", "contact"]])}
      ${staffForm("history", "Show customer history", [["Customer ID", "id"]])}
      <details><summary>Guest access and verified linking</summary>
      ${staffForm("revoke-guest", "Revoke guest code", [["Appointment ID", "id"]])}
      ${staffForm("recover-guest", "Issue replacement code", [["Appointment ID", "id"]],
        check("proof", "I verified the requester's entitlement independently of the booking contact", true))}
      ${staffForm("link", "Link a customer record", [["Customer ID", "id"], ["Signed-in customer's identity ID", "subject"]],
        check("proof", "I independently verified entitlement to the entire customer record", true))}
    </details></section>`;
  if (path === "/staff/services") {
    const choose = select("worker", "Barber", workers) + select("service", "Service", catalog.services);
    return `${nav}<section id="team"><h2>Team</h2>
      <p>${workers.map(({ name }) => escape(name)).join(", ") || "No barbers yet. Add yourself or another barber."}</p>
      ${staffForm("add-worker", "Add barber", [["Display name", "name"]])}
      <details><summary>Rename or change active status</summary>
      <ul>${workers.map((w) => `<li>${escape(w.name)} <code>${escape(w.id)}</code></li>`).join("")}</ul>
      ${staffForm("rename-worker", "Rename barber", [name], select("worker", "Barber", workers))}
      ${staffForm("worker-active", "Set worker active status", [worker], check("active", "Active"))}</details></section>
    <section id="services"><h2>Services</h2>
      ${catalog.services.length ? `<ul>${catalog.services.map((s) => `<li>${escape(s.name)} — ${escape(fmt.money(s.price, input.currency))}, ${escape(s.durationSeconds / 60)} min</li>`).join("")}</ul>` : "<p>No services yet.</p>"}
      ${staffForm("add-service", "Add service", [name, price, ["Duration (minutes)", "duration-minutes", "number", 'required min="1" step="1" value="30"']])}
      <details><summary>Advanced catalog settings</summary>
      <ul>${catalog.services.map((s) => `<li>${escape(s.name)} <code>${escape(s.id)}</code></li>`).join("")}</ul>
      ${staffForm("category", "Add category", [name])}
      ${staffForm("edit-service", "Edit service", [service, name, price, duration,
        ["Category ID (optional)", "category", "text", ""]], check("active", "Active"))}</details></section>
    <section id="assign"><h2>Who offers each service?</h2>
      ${catalog.eligibility.length ? `<ul>${catalog.eligibility.map(({ workerId, serviceId }) => `<li>${escape(workers.find((w) => w.id === workerId)?.name ?? "")}
        — ${escape(catalog.services.find((s) => s.id === serviceId)?.name ?? "")}</li>`).join("")}</ul>` : "<p>No services assigned yet.</p>"}
      ${workers.length && catalog.services.length ? staffForm("assign-service", "Assign service", [], choose) + `
      <details><summary>Change overrides or remove an assignment</summary>
      ${staffForm("eligibility", "Save overrides", [["Price override", "price", "number", 'min="0" step="0.01"'],
        ["Duration override in seconds", "duration", "number", 'min="1"']], choose)}
      ${staffForm("remove-eligibility", "Remove assignment", [], choose)}</details>` : "<p>Add a barber and a service first.</p>"}</section>`;
  }
  if (access.role !== "owner") throw new DenialError();
  return `${nav}<section><h2>Business and staff settings</h2>
      ${staffForm("profile", "Update business profile", [name, ["IANA time zone", "zone"], ["Currency code", "currency"]])}
      ${staffForm("policy", "Update booking policy", [["Slot interval in minutes", "interval", "number", 'required min="1"'],
        ["Booking horizon in days", "horizon", "number", 'required min="1"']])}
      ${staffForm("grant", "Grant staff access", [["Identity ID", "id"], role, ["Scope (business or own_worker)", "scope"], ["Worker ID (if scoped)", "worker", "text", ""]])}
      ${staffForm("revoke", "Revoke staff access", [["Identity ID", "id"]])}
    </section>`;
}

function intervals(value: string | undefined) {
  if (!value) return [];
  return value.split(",").map((part) => {
    const result = /^(\d\d:\d\d)\s*[-–]\s*(\d\d:\d\d)\s*(B)?$/i.exec(part.trim());
    if (!result?.[1] || !result[2]) throw new RequestError(400, "Use intervals like 09:00-17:00, 12:00-13:00 B.");
    return { startLocal: result[1], endLocal: result[2], isBreak: Boolean(result[3]) };
  });
}

export async function staffAction(app: ApplicationBoundary, actor: Staff, values: URLSearchParams): Promise<Result> {
  const f = (name: string) => field(values, name);
  const o = (name: string) => optional(values, name);
  const yes = (name: string) => o(name) === "yes";
  const result = (content: string): Result => ({ title: "Staff operation", content: `${content}<p><a href="/staff">Return to Staff</a></p>` });
  const go = (next: string): Result => ({ ...result("<p>Saved.</p>"), next });
  const created = (id: string) => result(`<p>Saved. Reference: <code>${escape(id)}</code></p>`);
  const workerId = () => f("worker");
  const serviceId = () => f("service");
  switch (f("action")) {
    case "outcome":
      await app.recordOutcome({ ...actor, appointmentId: f("id"), idempotencyKey: generateGuestSecret(),
        outcome: oneOf(f("outcome"), ["completed", "no_show", "unserved"] as const), reason: o("reason") });
      break;
    case "search": {
      const customers = await app.searchCustomers({ ...actor, query: f("query") });
      return result(customers.length ? `<ul>${customers.map((row) => `<li>${escape(row.name)} — ${escape(row.contact)}
        (<code>${escape(row.id)}</code>)</li>`).join("")}</ul>` : "<p>No customers matched.</p>");
    }
    case "history": {
      const items = await app.listCustomerAppointments({ ...actor, customerId: f("id") });
      return result(`<ul>${items.map((item) => `<li><a href="${appointmentLink(item.appointmentId)}">
        ${escape(item.workerName)} · ${escape(item.status)}</a></li>`).join("")}</ul>`);
    }
    case "correct":
      await app.correctCustomer({ ...actor, customerId: f("id"), name: f("name"), contact: f("contact") });
      break;
    case "revoke-guest":
      await app.revokeGuestAccess({ ...actor, appointmentId: f("id") });
      break;
    case "recover-guest": {
      const { secret } = await app.recoverGuestAccess({ ...actor, appointmentId: f("id"), proofAccepted: yes("proof") });
      return result(`<p>Deliver this replacement code privately after verifying entitlement: <code>${escape(secret)}</code></p>`);
    }
    case "link": {
      const subjectIdentityId = f("subject");
      if (subjectIdentityId === actor.actorIdentityId) throw new DenialError();
      await app.linkGuestCustomer({ ...actor, customerId: f("id"), subjectIdentityId, proofAccepted: yes("proof") });
      break;
    }
    case "add-worker":
      await app.addWorker({ ...actor, displayName: f("name") });
      return go("/staff");
    case "rename-worker":
      await app.updateWorker({ ...actor, workerId: workerId(), displayName: f("name") });
      break;
    case "worker-active":
      await app.setWorkerActive({ ...actor, workerId: workerId(), active: yes("active") });
      break;
    case "category":
      return created((await app.addServiceCategory({ ...actor, name: f("name") })).categoryId);
    case "add-service":
    case "edit-service": {
      const minutes = o("duration-minutes");
      const terms = { ...actor, name: f("name"), price: f("price"),
        durationSeconds: minutes ? Number(minutes) * 60 : Number(f("duration")), categoryId: o("category") };
      if (f("action") === "add-service") {
        await app.addService(terms);
        return go("/staff");
      }
      await app.updateService({ ...terms, serviceId: serviceId(), active: yes("active") });
      break;
    }
    case "assign-service":
      await app.assignWorkerService({ ...actor, workerId: workerId(), serviceId: serviceId() });
      return go("/staff");
    case "eligibility": {
      const terms = { ...actor, workerId: workerId(), serviceId: serviceId(), priceOverride: o("price"),
        durationOverrideSeconds: o("duration") ? Number(f("duration")) : undefined };
      if (await app.ports.store.getWorkerService(terms.workerId, terms.serviceId)) await app.updateWorkerService(terms);
      else await app.assignWorkerService(terms);
      break;
    }
    case "remove-eligibility":
      await app.removeWorkerService({ ...actor, workerId: workerId(), serviceId: serviceId() });
      break;
    case "hours":
      await app.setWeeklySchedule({ ...actor, workerId: workerId(), weekday: Number(f("weekday")), intervals: intervals(o("intervals")) });
      break;
    case "exception":
      await app.setScheduleException({ ...actor, workerId: workerId(), localDate: f("date"), intervals: intervals(o("intervals")), isDisruption: yes("disruption") });
      break;
    case "clear-exception":
      await app.clearScheduleException({ ...actor, workerId: workerId(), localDate: f("date") });
      break;
    case "closure":
      return created((await app.addBusinessClosure({ ...actor, start: instant(values, "start"), end: instant(values, "end"), isDisruption: yes("disruption") })).closureId);
    case "profile":
      await app.updateBusinessProfile({ ...actor, name: f("name"), timeZone: f("zone"), currency: f("currency") });
      break;
    case "policy":
      await app.updateBookingPolicy({ ...actor, slotIntervalMinutes: Number(f("interval")), bookingHorizonDays: Number(f("horizon")) });
      break;
    case "grant":
      await app.grantStaffAccess({ ...actor, userIdentityId: f("id"), role: oneOf(f("role"), ["owner", "staff"] as const),
        appointmentScope: oneOf(f("scope"), ["business", "own_worker"] as const), workerId: o("worker") });
      break;
    case "revoke":
      await app.revokeStaffAccess({ ...actor, userIdentityId: f("id") });
      break;
    default:
      throw new RequestError(400, "Unknown staff operation.");
  }
  return result("<p>Saved.</p>");
}
