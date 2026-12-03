import type { Appointment } from "../appointments/types";
import type { WeeklyWindow } from "../availability/types";
import type { BookingEvent } from "../events/types";
import type { Payment } from "../payments/types";
import type { Service } from "../services/types";
import { addDays, daysBetween, weekday, zonedCivilTimeToUtc, type CivilDate } from "../scheduling/time";
import type { TimeOff } from "../time-off/types";

export interface ReportEmployee {
  id: string;
  name: string;
}

export interface OperationalReport {
  bookings: number;
  completed: number;
  cancellations: number;
  noShows: number;
  noShowRate: number | null;
  collectedRevenueCents: number;
  paidTransactions: number;
  averageTransactionCents: number | null;
  onlineConfirmed: number;
  confirmedBookings: number;
  onlineShare: number | null;
  bookingStarts: number;
  onlineBookingConfirmed: number;
  conversionRate: number | null;
  rebookingRate: number | null;
  retentionRate: number | null;
  utilizationRate: number | null;
  byService: Array<{ id: string; name: string; count: number; revenueCents: number }>;
  byEmployee: Array<{ id: string; name: string; completed: number; revenueCents: number; utilization: number | null }>;
  byChannel: Array<{ channel: string; count: number }>;
  byMethod: Array<{ method: string; amountCents: number }>;
}

function inRange(instant: Date, from: Date, to: Date): boolean {
  return instant >= from && instant < to;
}

function netCollected(payment: Payment): number {
  if (payment.status !== "PAID" && payment.status !== "REFUNDED") return 0;
  return payment.amountCents - payment.refundedCents;
}

function serviceMinutes(appointment: Appointment, services: Service[]): number {
  if (appointment.durationMinutes > 0) return appointment.durationMinutes;
  return services.find((service) => service.id === appointment.serviceId)?.durationMinutes ?? 0;
}

function availableMinutes(input: {
  employeeId: string;
  windows: WeeklyWindow[];
  timeOff: TimeOff[];
  fromDate: CivilDate;
  toDate: CivilDate;
  timeZone: string;
}): number {
  let total = 0;
  for (let offset = 0; offset <= daysBetween(input.fromDate, input.toDate); offset += 1) {
    const date = addDays(input.fromDate, offset);
    const day = weekday(date);
    for (const window of input.windows) {
      if (window.employeeId !== input.employeeId || window.dayOfWeek !== day) continue;
      const start = zonedCivilTimeToUtc(date, window.startMinute, input.timeZone);
      const end = zonedCivilTimeToUtc(date, window.endMinute, input.timeZone);
      let minutes = window.endMinute - window.startMinute;
      for (const off of input.timeOff) {
        if (off.employeeId !== input.employeeId) continue;
        const overlapStart = Math.max(start.getTime(), off.startsAt.getTime());
        const overlapEnd = Math.min(end.getTime(), off.endsAt.getTime());
        if (overlapEnd > overlapStart) minutes -= (overlapEnd - overlapStart) / 60_000;
      }
      total += Math.max(0, minutes);
    }
  }
  return total;
}

export function buildOperationalReport(input: {
  from: Date;
  to: Date;
  fromDate: CivilDate;
  toDate: CivilDate;
  timeZone: string;
  now?: Date;
  appointments: Appointment[];
  payments: Payment[];
  services: Service[];
  employees: ReportEmployee[];
  windows: WeeklyWindow[];
  timeOff: TimeOff[];
  events: BookingEvent[];
}): OperationalReport {
  const now = input.now ?? new Date();
  const visits = input.appointments.filter((appointment) => inRange(appointment.startsAt, input.from, input.to));
  const active = visits.filter((appointment) => appointment.status !== "CANCELLED");
  const completed = visits.filter((appointment) => appointment.status === "COMPLETED");
  const eligible = visits.filter(
    (appointment) =>
      appointment.status === "COMPLETED" ||
      appointment.status === "NO_SHOW" ||
      (appointment.status !== "CANCELLED" && appointment.status !== "PENDING" && appointment.startsAt < now),
  );
  const noShows = visits.filter((appointment) => appointment.status === "NO_SHOW");
  const visitIds = new Set(visits.map((appointment) => appointment.id));
  const payments = input.payments.filter((payment) => visitIds.has(payment.appointmentId));
  const collected = payments.filter((payment) => payment.status === "PAID" || payment.status === "REFUNDED");
  const collectedRevenueCents = collected.reduce((sum, payment) => sum + netCollected(payment), 0);
  const confirmedOnlineEvents = input.events.filter(
    (event) => event.kind === "CONFIRMED" && inRange(event.createdAt, input.from, input.to),
  ).length;
  const starts = input.events.filter(
    (event) => event.kind === "STARTED" && inRange(event.createdAt, input.from, input.to),
  ).length;
  const completedWithRebook = completed.filter((appointment) =>
    input.appointments.some(
      (other) =>
        other.customerId === appointment.customerId &&
        other.id !== appointment.id &&
        other.status !== "CANCELLED" &&
        other.startsAt > appointment.startsAt,
    ),
  );
  const priorCustomers = new Set(
    input.appointments
      .filter((appointment) => appointment.status === "COMPLETED" && appointment.startsAt < input.from)
      .map((appointment) => appointment.customerId),
  );
  const returned = [...priorCustomers].filter((customerId) =>
    completed.some((appointment) => appointment.customerId === customerId),
  );
  const completedMinutes = completed.reduce((sum, appointment) => sum + serviceMinutes(appointment, input.services), 0);
  const openMinutes = input.employees.reduce(
    (sum, employee) =>
      sum +
      availableMinutes({
        employeeId: employee.id,
        windows: input.windows,
        timeOff: input.timeOff,
        fromDate: input.fromDate,
        toDate: input.toDate,
        timeZone: input.timeZone,
      }),
    0,
  );

  const channels = ["ONLINE", "PHONE", "WHATSAPP", "WALK_IN"] as const;
  const methods = ["ONLINE", "CASH", "TERMINAL", "OTHER"] as const;

  return {
    bookings: visits.length,
    completed: completed.length,
    cancellations: visits.filter((appointment) => appointment.status === "CANCELLED").length,
    noShows: noShows.length,
    noShowRate: eligible.length === 0 ? null : noShows.length / eligible.length,
    collectedRevenueCents,
    paidTransactions: collected.length,
    averageTransactionCents: collected.length === 0 ? null : Math.round(collectedRevenueCents / collected.length),
    onlineConfirmed: active.filter((appointment) => appointment.channel === "ONLINE").length,
    confirmedBookings: active.length,
    onlineShare: active.length === 0 ? null : active.filter((appointment) => appointment.channel === "ONLINE").length / active.length,
    bookingStarts: starts,
    onlineBookingConfirmed: confirmedOnlineEvents,
    conversionRate: starts === 0 ? null : confirmedOnlineEvents / starts,
    rebookingRate: completed.length === 0 ? null : completedWithRebook.length / completed.length,
    retentionRate: priorCustomers.size === 0 ? null : returned.length / priorCustomers.size,
    utilizationRate: openMinutes === 0 ? null : completedMinutes / openMinutes,
    byService: input.services.map((service) => {
      const rows = active.filter((appointment) => appointment.serviceId === service.id);
      return {
        id: service.id,
        name: service.name,
        count: rows.length,
        revenueCents: rows.reduce((sum, appointment) => sum + appointment.priceCents, 0),
      };
    }),
    byEmployee: input.employees.map((employee) => {
      const rows = completed.filter((appointment) => appointment.employeeId === employee.id);
      const minutes = availableMinutes({
        employeeId: employee.id,
        windows: input.windows,
        timeOff: input.timeOff,
        fromDate: input.fromDate,
        toDate: input.toDate,
        timeZone: input.timeZone,
      });
      const done = rows.reduce((sum, appointment) => sum + serviceMinutes(appointment, input.services), 0);
      return {
        id: employee.id,
        name: employee.name,
        completed: rows.length,
        revenueCents: rows.reduce((sum, appointment) => {
          const related = payments.filter((payment) => payment.appointmentId === appointment.id);
          const net = related.reduce((total, payment) => total + netCollected(payment), 0);
          return sum + (related.length > 0 ? net : appointment.priceCents);
        }, 0),
        utilization: minutes === 0 ? null : done / minutes,
      };
    }),
    byChannel: channels.map((channel) => ({
      channel,
      count: active.filter((appointment) => appointment.channel === channel).length,
    })),
    byMethod: methods.map((method) => ({
      method,
      amountCents: collected
        .filter((payment) => payment.method === method)
        .reduce((sum, payment) => sum + netCollected(payment), 0),
    })),
  };
}
