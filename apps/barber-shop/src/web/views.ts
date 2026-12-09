import type { AppointmentDetails, Quote } from "@barber-shop/core";
import { addMoney } from "@barber-shop/core";

export type Catalog = {
  workers: { id: string; name: string }[];
  services: { id: string; name: string; price: string; durationSeconds: number }[];
  eligibility: { workerId: string; serviceId: string }[];
};

export const escape = (text: string | number): string => String(text).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char] ?? char);

export const hidden = (name: string, value: string): string =>
  `<input type="hidden" name="${escape(name)}" value="${escape(value)}">`;

export const fieldLabel = (label: string, name: string, type = "text", attrs = "required"): string =>
  `<label>${escape(label)}<input name="${escape(name)}" type="${type}" ${attrs}></label>`;

export const form = (action: string, button: string, content: string, extraButtons = ""): string =>
  `<form method="post" action="${action}">${content}<button>${escape(button)}</button>${extraButtons}</form>`;

export function options(items: { id: string; name: string }[], selected?: string): string {
  return items.map(({ id, name }) =>
    `<option value="${escape(id)}"${selected === id ? " selected" : ""}>${escape(name)}</option>`).join("");
}

export type BookingSelection = {
  appointmentId?: string;
  workerId?: string;
  serviceIds?: string[];
  date?: string;
  channel?: string;
  extraService?: boolean;
};

export function selection(catalog: Catalog, today: string, end: string, current: BookingSelection = {}): string {
  const { appointmentId, workerId, channel, extraService } = current;
  const services = current.serviceIds ?? [];
  const count = Math.max(1, services.length + (extraService ? 1 : 0), Math.min(3, catalog.services.length));
  const serviceFields = Array.from({ length: count }, (_, index) =>
    `<label>Service ${index + 1}${index === 0 ? "" : " (optional)"}<select name="service" ${index === 0 ? "required" : ""}>
      <option value="">Choose a service</option>${options(catalog.services, services[index])}</select></label>`).join("");
  return form("/slots", "Find times", `
    ${appointmentId ? hidden("appointment", appointmentId) : ""}
    ${channel ? hidden("channel", channel) : ""}
    ${serviceFields}
    <label>Barber<select name="worker" required><option value="">Choose a barber</option>${options(catalog.workers, workerId)}</select></label>
    ${fieldLabel("Date at the shop", "date", "date", `required min="${today}" max="${end}" value="${escape(current.date || today)}"`)}`,
  count < catalog.services.length ? '<button name="add-service" value="yes" formnovalidate>Add another service</button>' : "");
}

export function formatters(locale: string, timeZone: string) {
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeStyle: "short", timeZone });
  return {
    date: (value: Date) => date.format(value),
    money: (price: string, currency: string) => {
      try {
        return new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 4 })
          .format(price as unknown as number);
      } catch {
        return `${price} ${currency}`;
      }
    },
  };
}

export function quoteSummary(quote: Quote, catalog: Catalog, fmt: ReturnType<typeof formatters>): string {
  const total = quote.items.reduce((sum, item) => addMoney(sum, item.price), "0");
  return `<p>${escape(fmt.date(quote.start))} – ${escape(fmt.date(quote.end))}</p>
    <ul>${quote.items.map((item) => `<li>${escape(catalog.services.find((service) => service.id === item.serviceId)?.name ?? "Service")}:
      ${escape(fmt.money(item.price, quote.currency))}, ${escape(item.durationSeconds / 60)} min</li>`).join("")}</ul>
    <p><strong>Total: ${escape(fmt.money(total, quote.currency))}</strong></p>`;
}

export function appointmentSummary(detail: AppointmentDetails, fmt: ReturnType<typeof formatters>): string {
  return `<p><strong>${escape(detail.status.replaceAll("_", " "))}</strong> · ${escape(detail.workerName)}</p>
    <p>${escape(fmt.date(detail.start))} – ${escape(fmt.date(detail.end))}</p>
    <ul>${detail.items.map((item) => `<li>${escape(item.serviceName)}: ${escape(fmt.money(item.price, detail.currency))}</li>`).join("")}</ul>
    <p><strong>Total: ${escape(fmt.money(detail.total, detail.currency))}</strong></p>`;
}

export function page(brand: string, title: string, content: string, viewer: {
  signedIn: boolean; staff: boolean; path: string; preview?: boolean;
}): string {
  const { signedIn, staff, path, preview } = viewer;
  const staffPage = staff && path.startsWith("/staff");
  const nav = (href: string, label: string) =>
    `<a href="${href}"${path === href ? ' aria-current="page"' : ""}>${label}</a>`;
  const account = nav("/account", "Account") + form("/sign-out", "Sign out", "");
  const links = staffPage ? `<a href="/?preview=1">Customer preview</a>${account}` : `
    ${nav("/", "Book an appointment")}${nav("/manage", "Manage booking")}
    ${preview ? '<a href="/staff">Back to Staff</a>' : `
    ${staff ? nav("/staff", "Staff") : ""}
    ${signedIn ? nav("/mine", "My appointments") + account : nav("/account", "Sign in")}`}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escape(title)} · ${escape(brand)}</title><link rel="stylesheet" href="/styles.css"></head>
    <body><a class="skip" href="#main">Skip to content</a><header><nav aria-label="Main">
    <a class="brand" href="${staffPage ? "/staff" : "/"}">${escape(brand)}</a>
    ${links}
    </nav></header><main${staffPage ? ' class="workspace"' : ""} id="main" tabindex="-1"><h1>${escape(title)}</h1>${content}</main></body></html>`;
}

export const styles = `
  :root{font:100%/1.5 system-ui,sans-serif;color:#211b16;background:#f8f3eb}
  *,*::before,*::after{box-sizing:border-box}
  body{margin:0} header{background:#242017;color:#fff4da}
  nav,main{max-width:48rem;margin:auto;padding:1rem clamp(1rem,5vw,2rem)}
  nav{display:flex;flex-wrap:wrap;gap:.75rem;align-items:center}nav a{color:inherit}
  a{color:#523b11;text-underline-offset:.18em} h1{line-height:1.13;font-size:clamp(2rem,7vw,3rem);margin-block:1.2rem}
  h2,h3{line-height:1.25} h2:first-child,h3:first-child{margin-top:0}
  .brand{font-weight:750;margin-right:auto} .workspace{max-width:65rem}
  .section-nav{display:flex;flex-wrap:wrap;gap:.45rem;margin-block:1rem}
  .section-nav a,.button-link{padding:.44rem .75rem;border-radius:.35rem;background:#ede2d2}
  [aria-current=page]{font-weight:750} .section-nav [aria-current=page],.button-link.primary{background:#242017;color:#fff4da}
  .actions{display:flex;flex-wrap:wrap;gap:.65rem;align-items:center}
  .lead,.hint{color:#53483d} .notice{border-left:.25rem solid #806027;padding:.5rem .85rem;background:#fff9e9}
  details{margin-block:1rem} summary{font-weight:650;cursor:pointer}
  fieldset{margin:0;min-width:0;border:1px solid #b1a28e;border-radius:.4rem;padding:.7rem}
  .columns{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr));gap:.8rem}
  .week{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,10rem),1fr));gap:.65rem}
  .week li{background:#fff;border:1px solid #b1a28e;border-radius:.4rem;padding:.65rem}
  .week p{margin:.25rem 0} .week [aria-current=page]{font-weight:750}
  .auxiliary{background:#fff;color:#242017}
  form{display:grid;gap:.8rem;margin-block:1rem} nav form{display:inline;margin:0}
  label{display:grid;gap:.25rem;font-weight:600} input,select,button,textarea{font:inherit;max-width:100%;padding:.55rem .65rem}
  input,select,textarea{color:inherit;border:1px solid #695845;border-radius:.25rem;background:#fff}
  button{border:2px solid #242017;border-radius:.35rem;background:#242017;color:#fff4da;cursor:pointer;justify-self:start}
  :focus-visible{outline:3px solid #1869a4;outline-offset:3px} nav :focus-visible{outline-color:#a6d9fc}
  article,section{margin-block:1rem;padding:1rem;border:1px solid #b1a28e;border-radius:.4rem;background:#fff}
  code{overflow-wrap:anywhere} .skip{position:absolute;top:-5rem;background:#fff;padding:.5rem}.skip:focus{top:.25rem}
  [role=alert]{border-left:.25rem solid #8b2318;padding:.5rem .75rem}
`;
