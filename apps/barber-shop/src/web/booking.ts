import { RequestError } from "./http.js";
import { escape, fieldLabel, form, hidden, options, type Catalog, type formatters } from "./views.js";

type Menu = {
  catalog: Catalog;
  currency: string;
  fmt: ReturnType<typeof formatters>;
  preview: boolean;
};

export function bookingLink(services: string[], preview: boolean, choices: Record<string, string> = {}) {
  const query = new URLSearchParams(choices);
  services.forEach((id) => query.append("service", id));
  if (preview) query.set("preview", "1");
  return `/booking?${escape(query.toString())}`;
}

function offeredServices(catalog: Catalog) {
  const offered = new Set(catalog.eligibility.map((pair) => pair.serviceId));
  return catalog.services.filter((service) => offered.has(service.id));
}

export function serviceMenu({ catalog, currency, fmt, preview }: Menu, selected: string[] = [], extra = false) {
  const offered = offeredServices(catalog);
  if (!offered.length) return '<p class="notice">Online bookings aren’t open yet. Check back later.</p>';
  const listed = offered.map((service) => ({
    id: service.id, name: `${service.name} — ${fmt.money(service.price, currency)} · ${service.durationSeconds / 60} min`,
  }));
  const count = Math.max(1, Math.min(offered.length, selected.length + (extra ? 1 : 0)));
  return `<section><h2>1. Choose your services</h2><p>No account needed. Prices shown are standard rates; you’ll see your exact quote before confirming.</p>
    <form method="get" action="/booking">${preview ? hidden("preview", "1") : ""}
    ${Array.from({ length: count }, (_, i) => `<label>${i ? `Service ${i + 1} (optional)` : "Service"}
      <select name="service" ${i === 0 ? "required" : ""}><option value="">Choose a service</option>${options(listed, selected[i])}</select></label>`).join("")}
    <div class="actions"><button>Choose a barber &amp; date</button>${count < offered.length
      ? '<button class="auxiliary" name="extra" value="1" formnovalidate>Add another service</button>' : ""}</div></form></section>`;
}

export function bookingPicker({ catalog, preview }: Menu, services: string[], today: string, lastDate: string, current: {
  workerId?: string; date?: string; noTimes?: boolean;
} = {}): string {
  const offered = offeredServices(catalog);
  const chosen = services.map((id) => offered.find((service) => service.id === id));
  if (!services.length || new Set(services).size !== services.length || chosen.some((service) => !service)) {
    throw new RequestError(400, "Choose one or more different services from the menu.");
  }
  const workerServices = new Map<string, Set<string>>();
  for (const { workerId, serviceId } of catalog.eligibility) {
    const set = workerServices.get(workerId) ?? new Set<string>();
    set.add(serviceId);
    workerServices.set(workerId, set);
  }
  const eligible = catalog.workers.filter(({ id }) => services.every((serviceId) => workerServices.get(id)?.has(serviceId)));
  const back = `<a href="${bookingLink(services, preview, { edit: "1" })}">Change services</a>`;
  const picker = eligible.length ? form("/slots", "Find times", `
    ${services.map((id) => hidden("service", id)).join("")}${preview ? hidden("preview", "1") : ""}
    <label>Barber<select name="worker" required><option value="">Choose a barber</option>
      ${options(eligible, current.workerId ?? (eligible.length === 1 ? eligible[0]?.id : undefined))}</select></label>
    ${fieldLabel("Date at the shop", "date", "date", `required min="${today}" max="${lastDate}" value="${escape(current.date ?? today)}"`)}`,
    current.noTimes ? '<button class="auxiliary" name="next" value="1">Look for times in the next 7 days</button>' : "") :
    '<p class="notice">No barber offers all the selected services. Try a different combination.</p>';
  return `<section><h2>2. Choose a barber and date</h2><p>${chosen.map((service) => escape(service?.name ?? "")).join(" → ")} · ${back}</p>${picker}</section>`;
}
