import type { ApplicationBoundary, StaffAccessRecord } from "@barber-shop/core";
import { escape, type Catalog } from "./views.js";

export const canConfigure = (access: StaffAccessRecord) => access.role === "owner" || access.appointmentScope === "business";

export function staffNav(access: StaffAccessRecord, path: string): string {
  const links = [
    ["/staff", "Today"], ["/staff/appointments", "Appointments"], ["/staff/book", "Book for a customer"],
    ...(canConfigure(access) ? [["/staff/hours", "Working hours"], ["/staff/services", "Services & team"], ["/staff/customers", "Customers"]] : []),
    ...(access.role === "owner" ? [["/staff/settings", "Settings"]] : []),
  ];
  return `<div class="section-nav" role="navigation" aria-label="Staff workspace">${links.map(([href, label]) =>
    `<a href="${href}"${href === path ? ' aria-current="page"' : ""}>${escape(label ?? "")}</a>`).join("")}</div>`;
}

export async function setupChecklist(app: ApplicationBoundary, catalog: Catalog, today: string, lastDate: string): Promise<string> {
  const linked = [...new Set(catalog.eligibility.map((row) => row.workerId))];
  const hasHours = (await Promise.all(linked.map(async (id) => {
    const [hours, exceptions] = await Promise.all([
      app.ports.store.listWorkingHours(id), app.ports.store.listScheduleExceptions(id),
    ]);
    return hours.some((row) => !row.isBreak) || exceptions.some((row) =>
      row.localDate >= today && row.localDate <= lastDate && row.intervals.some((interval) => !interval.isBreak));
  }))).some(Boolean);
  const steps = [
    { done: catalog.workers.length > 0, label: "Add yourself or a barber", href: "/staff/services#team" },
    { done: catalog.services.length > 0, label: "Add a service", href: "/staff/services#services" },
    { done: linked.length > 0, label: "Assign the service to a barber", href: "/staff/services#assign" },
    { done: hasHours, label: "Set working hours", href: linked.length === 1 ? `/staff/hours?worker=${encodeURIComponent(linked[0] ?? "")}` : "/staff/hours" },
  ];
  const next = steps.find((step) => !step.done);
  return next ? `<section><h2>Get ready for your first booking</h2>
    <ol>${steps.map(({ done, label }) => `<li>${label}${done ? " — Done" : ""}</li>`).join("")}</ol>
    <p><a class="button-link primary" href="${next.href}">Next: ${next.label}</a></p></section>` : "";
}
