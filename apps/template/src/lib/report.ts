import {
  addDays,
  buildOperationalReport,
  civilDateInZone,
  daysBetween,
  parseCivilDate,
  zonedDayRange,
  type CivilDate,
  type OperationalReport,
} from "@barbershop/core";
import { loadShop, type ShopSnapshot } from "./shop";

export interface ReportWindow {
  fromDate: CivilDate;
  toDate: CivilDate;
  report: OperationalReport;
}

export async function loadReport(timeZone: string, from?: string, to?: string): Promise<ReportWindow> {
  const shop = await loadShop({ includeInactive: true });
  const today = civilDateInZone(new Date(), timeZone);
  let fromDate = addDays(today, -29);
  let toDate = today;
  try {
    if (from) fromDate = parseCivilDate(from);
    if (to) toDate = parseCivilDate(to);
  } catch {
    fromDate = addDays(today, -29);
    toDate = today;
  }
  if (daysBetween(fromDate, toDate) < 0) {
    const swap = fromDate;
    fromDate = toDate;
    toDate = swap;
  }

  const windows = [...shop.availability.values()].flat();
  return {
    fromDate,
    toDate,
    report: buildOperationalReport({
      from: zonedDayRange(fromDate, timeZone).from,
      to: zonedDayRange(toDate, timeZone).to,
      fromDate,
      toDate,
      timeZone,
      appointments: shop.appointments,
      payments: shop.payments,
      services: shop.services,
      employees: shop.employees,
      windows,
      timeOff: shop.timeOff,
      events: shop.events,
    }),
  };
}

export function reportCsv(shop: ShopSnapshot, from: Date, to: Date): string {
  const rows = [
    ["תאריך", "לקוח", "שירות", "ספר", "סטטוס", "ערוץ", "מחיר", "שולם", "הוחזר", "אמצעי"],
    ...shop.appointments
      .filter((appointment) => appointment.startsAt >= from && appointment.startsAt < to)
      .map((appointment) => {
        const payments = shop.payments.filter((payment) => payment.appointmentId === appointment.id);
        const paid = payments.reduce((sum, payment) => {
          if (payment.status !== "PAID" && payment.status !== "REFUNDED") return sum;
          return sum + payment.amountCents - payment.refundedCents;
        }, 0);
        const refunded = payments.reduce((sum, payment) => sum + payment.refundedCents, 0);
        return [
          appointment.startsAt.toISOString(),
          shop.customers.find((customer) => customer.id === appointment.customerId)?.name ?? "",
          shop.services.find((service) => service.id === appointment.serviceId)?.name ?? "",
          shop.employees.find((employee) => employee.id === appointment.employeeId)?.name ?? "",
          appointment.status,
          appointment.channel,
          String(appointment.priceCents / 100),
          String(paid / 100),
          String(refunded / 100),
          payments.map((payment) => payment.method).join("|"),
        ];
      }),
  ];
  return rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\n");
}
