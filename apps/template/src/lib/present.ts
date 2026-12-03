import type { AppointmentRow } from "@barbershop/admin";
import type { Appointment } from "@barbershop/core";
import { formatMoney } from "@barbershop/ui";
import { statusLabels } from "./labels";
import type { ShopSnapshot } from "./shop";

export function toAppointmentRow(appointment: Appointment, shop: ShopSnapshot): AppointmentRow {
  const customer = shop.customers.find((item) => item.id === appointment.customerId);
  const service = shop.services.find((item) => item.id === appointment.serviceId);
  const employee = shop.employees.find((item) => item.id === appointment.employeeId);
  const addonNames = appointment.addons.map((addon) => addon.name).join(", ");
  const status = statusLabels[appointment.status] ?? appointment.status;

  return {
    id: appointment.id,
    href: `/admin/appointments/${appointment.id}`,
    when: new Intl.DateTimeFormat("he-IL", {
      timeZone: shop.business.timezone,
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(appointment.startsAt),
    customer: customer?.name ?? "אורח",
    service: addonNames ? `${service?.name ?? "שירות"} + ${addonNames}` : (service?.name ?? "שירות"),
    employee: employee?.name ?? "ספר",
    status: appointment.late ? `${status} · איחור` : status,
    price: formatMoney(appointment.priceCents || service?.priceCents || 0),
  };
}
