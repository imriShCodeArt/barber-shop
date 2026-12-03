import type { AppointmentAddon, AppointmentStatus, BookingChannel } from "../appointments/types";
import { allowedTransitions, blocksAvailability } from "../appointments/types";
import type { Payment, PaymentMethod } from "../payments/types";
import { canCancelAppointment, type BookingPolicy } from "../policies/booking-policy";
import { DomainError } from "../errors";
import { createToken } from "../ids";
import type { MessageDelivery, MessageKind } from "../messages/types";
import type { Repositories } from "../repositories";
import { assertFitsWindow, assertNoOverlap, quoteSlots, type QuotedSlot } from "../scheduling/quote";
import { overlaps } from "../scheduling/slots";
import {
  civilDateInZone,
  daysBetween,
  formatTimeInZone,
  minuteOfDayInZone,
  zonedDayRange,
} from "../scheduling/time";
import { messageCopy } from "./messages";

export interface CustomerDetails {
  name: string;
  email?: string | null;
  phone?: string | null;
  notes?: string | null;
}

export interface PaymentGateway {
  collect(input: { amountCents: number; appointmentId: string }): Promise<{ ok: boolean; reference: string }>;
}

export const simulatedGateway: PaymentGateway = {
  async collect(input) {
    return { ok: true, reference: `simulated:${input.appointmentId}` };
  },
};

export interface BookedVisit {
  appointmentId: string;
  manageToken: string;
  startsAt: Date;
  endsAt: Date;
  serviceName: string;
  employeeName: string;
  customerName: string;
  priceCents: number;
  paymentStatus: Payment["status"];
}

function manageUrl(origin: string | undefined, token: string): string {
  const path = `/manage/${token}`;
  return origin ? `${origin}${path}` : path;
}

function whenLabel(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("he-IL", {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "numeric",
    minute: "2-digit",
  }).format(instant);
}

async function requireBusiness(repos: Repositories, businessId: string) {
  const business = await repos.businesses.findById(businessId);
  if (!business) throw new DomainError("BUSINESS_NOT_FOUND", "המספרה לא נמצאה.");
  return business;
}

function assertDateAllowed(timeZone: string, maxAdvanceDays: number, startsAt: Date, now = new Date()): void {
  const today = civilDateInZone(now, timeZone);
  const date = civilDateInZone(startsAt, timeZone);
  const delta = daysBetween(today, date);
  if (delta < 0 || delta > maxAdvanceDays) {
    throw new DomainError("DATE_OUT_OF_RANGE", "היום הזה מחוץ לחלון ההזמנות.");
  }
}

export function createDeskService(
  repos: Repositories,
  options?: { delivery?: MessageDelivery; gateway?: PaymentGateway },
) {
  const delivery = options?.delivery;
  const gateway = options?.gateway ?? simulatedGateway;

  async function matchCustomer(businessId: string, input: CustomerDetails) {
    const name = input.name.trim();
    const email = input.email?.trim().toLowerCase() || null;
    const phone = input.phone?.trim() || null;
    if (name.length < 2) throw new DomainError("CUSTOMER_INVALID", "הזינו שם.");
    if (!email && !phone) throw new DomainError("CUSTOMER_INVALID", "צריך טלפון או אימייל.");

    const byEmail = email ? await repos.customers.findByEmail(businessId, email) : null;
    const existing = byEmail ?? (phone ? await repos.customers.findByPhone(businessId, phone) : null);
    if (existing) {
      return repos.customers.update(existing.id, {
        name,
        email: email ?? existing.email,
        phone: phone ?? existing.phone,
      });
    }

    return repos.customers.create({
      businessId,
      name,
      email,
      phone,
      notes: null,
    });
  }

  async function notify(input: {
    businessId: string;
    appointmentId: string;
    customerId: string;
    kind: MessageKind;
    serviceName: string;
    employeeName: string;
    startsAt: Date;
    timeZone: string;
    businessName: string;
    token: string;
    origin?: string;
    summary: string;
  }) {
    const customer = await repos.customers.findById(input.customerId);
    const copy = messageCopy({
      kind: input.kind,
      businessName: input.businessName,
      serviceName: input.serviceName,
      employeeName: input.employeeName,
      when: whenLabel(input.startsAt, input.timeZone),
      manageUrl: manageUrl(input.origin, input.token),
    });
    let status: "LOGGED" | "SENT" | "FAILED" = "LOGGED";
    if (customer?.email && delivery) {
      try {
        status = await delivery.send({ to: customer.email, subject: copy.subject, body: copy.body });
      } catch {
        status = "FAILED";
      }
    }
    await repos.messages.create({
      businessId: input.businessId,
      appointmentId: input.appointmentId,
      kind: input.kind,
      status,
      recipient: customer?.email ?? customer?.phone ?? "דלפק",
      subject: copy.subject,
      body: copy.body,
    });
    await repos.logs.create({
      businessId: input.businessId,
      appointmentId: input.appointmentId,
      summary: input.summary,
    });
  }

  async function namesFor(appointment: {
    serviceId: string;
    employeeId: string;
    addons?: Array<{ name: string }>;
  }) {
    const [service, employee] = await Promise.all([
      repos.services.findById(appointment.serviceId),
      repos.employees.findById(appointment.employeeId),
    ]);
    const addonNames = (appointment.addons ?? []).map((addon) => addon.name).filter(Boolean);
    return {
      serviceName: [service?.name ?? "שירות", ...addonNames].join(" + "),
      employeeName: employee?.name ?? "ספר",
    };
  }

  async function busyFor(employeeId: string, startsAt: Date, timeZone: string, excludeId?: string) {
    const range = zonedDayRange(civilDateInZone(startsAt, timeZone), timeZone);
    const [appointments, timeOff] = await Promise.all([
      repos.appointments.listOverlapping(employeeId, range.from, range.to, { excludeId }),
      repos.timeOff.listForEmployee(employeeId),
    ]);
    return [
      ...appointments
        .filter((appointment) => blocksAvailability(appointment.status))
        .map((appointment) => ({ startsAt: appointment.startsAt, endsAt: appointment.endsAt })),
      ...timeOff.map((item) => ({ startsAt: item.startsAt, endsAt: item.endsAt })),
    ];
  }

  return {
    async getSlots(input: {
      businessId: string;
      employeeId: string;
      serviceId: string;
      date: string;
      addonIds?: string[];
      lockedAddons?: AppointmentAddon[];
      excludeAppointmentId?: string;
      ignoreNotice?: boolean;
    }): Promise<QuotedSlot[]> {
      const quoted = await quoteSlots(repos, input);
      return quoted.slots;
    },

    async trackStart(businessId: string): Promise<void> {
      await requireBusiness(repos, businessId);
      await repos.bookingEvents.create({ businessId, kind: "STARTED" });
    },

    async book(input: {
      businessId: string;
      employeeId: string;
      serviceId: string;
      startsAt: Date;
      addonIds?: string[];
      customer: CustomerDetails;
      payOnline?: boolean;
      origin?: string;
    }): Promise<BookedVisit> {
      const business = await requireBusiness(repos, input.businessId);
      assertDateAllowed(business.timezone, business.policy.maxAdvanceDays, input.startsAt);
      const date = civilDateInZone(input.startsAt, business.timezone);
      const quoted = await quoteSlots(repos, {
        businessId: input.businessId,
        employeeId: input.employeeId,
        serviceId: input.serviceId,
        date,
        addonIds: input.addonIds,
      });
      const slot = quoted.slots.find((item) => item.startsAt.getTime() === input.startsAt.getTime());
      if (!slot) throw new DomainError("SLOT_UNAVAILABLE", "השעה הזו לא פנויה.");
      assertNoOverlap(
        { startsAt: slot.startsAt, endsAt: slot.occupiedUntil },
        await busyFor(input.employeeId, slot.startsAt, business.timezone),
      );

      const customer = await matchCustomer(input.businessId, {
        ...input.customer,
        notes: input.customer.notes,
      });
      const appointment = await repos.appointments.create({
        businessId: input.businessId,
        employeeId: input.employeeId,
        serviceId: input.serviceId,
        customerId: customer.id,
        startsAt: slot.startsAt,
        endsAt: slot.occupiedUntil,
        status: "CONFIRMED",
        channel: "ONLINE",
        priceCents: quoted.priceCents,
        durationMinutes: quoted.durationMinutes,
        bufferMinutes: quoted.bufferMinutes,
        manageToken: createToken(),
        addons: quoted.addons,
        notes: input.customer.notes?.trim() || null,
      });

      let payment = await repos.payments.create({
        businessId: input.businessId,
        appointmentId: appointment.id,
        method: input.payOnline ? "ONLINE" : "OTHER",
        status: "PENDING",
        amountCents: quoted.priceCents,
        note: input.payOnline ? null : "לתשלום במספרה",
      });

      if (input.payOnline && quoted.priceCents > 0) {
        const result = await gateway.collect({ amountCents: quoted.priceCents, appointmentId: appointment.id });
        payment = await repos.payments.update(payment.id, {
          status: result.ok ? "PAID" : "FAILED",
          note: result.ok
            ? "שער תשלום לדוגמה. פרטי כרטיס לא נשמרים במערכת."
            : "החיוב נכשל. התשלום ייגבה במספרה.",
        });
      }

      const names = await namesFor(appointment);
      await repos.bookingEvents.create({ businessId: input.businessId, kind: "CONFIRMED" });
      await notify({
        businessId: input.businessId,
        appointmentId: appointment.id,
        customerId: customer.id,
        kind: "CONFIRMATION",
        ...names,
        startsAt: appointment.startsAt,
        timeZone: business.timezone,
        businessName: business.name,
        token: appointment.manageToken,
        origin: input.origin,
        summary: "נקבע אונליין",
      });

      return {
        appointmentId: appointment.id,
        manageToken: appointment.manageToken,
        startsAt: appointment.startsAt,
        endsAt: slot.endsAt,
        serviceName: names.serviceName,
        employeeName: names.employeeName,
        customerName: customer.name,
        priceCents: quoted.priceCents,
        paymentStatus: payment.status,
      };
    },

    async joinWaitlist(input: {
      businessId: string;
      serviceId: string;
      employeeId?: string | null;
      customer: CustomerDetails;
    }): Promise<{ entryId: string }> {
      const business = await requireBusiness(repos, input.businessId);
      const service = await repos.services.findById(input.serviceId);
      if (!service || service.businessId !== business.id || !service.active) {
        throw new DomainError("SERVICE_NOT_FOUND", "השירות הזה לא זמין.");
      }
      if (input.employeeId) {
        const employee = await repos.employees.findById(input.employeeId);
        if (!employee || employee.businessId !== business.id) {
          throw new DomainError("EMPLOYEE_NOT_FOUND", "הספר הזה לא זמין.");
        }
      }
      const customer = await matchCustomer(input.businessId, input.customer);
      const entry = await repos.waitlist.create({
        businessId: input.businessId,
        customerId: customer.id,
        serviceId: service.id,
        employeeId: input.employeeId ?? null,
        notes: input.customer.notes?.trim() || null,
      });
      return { entryId: entry.id };
    },

    async closeWaitlist(input: { businessId: string; entryId: string }): Promise<void> {
      const entry = await repos.waitlist.findById(input.entryId);
      if (!entry || entry.businessId !== input.businessId) {
        throw new DomainError("WAITLIST_NOT_FOUND", "הרשומה לא נמצאה.");
      }
      await repos.waitlist.update(entry.id, { status: "CLOSED" });
    },

    async guestCancel(input: { token: string; origin?: string }): Promise<void> {
      const appointment = await repos.appointments.findByManageToken(input.token);
      if (!appointment) throw new DomainError("APPOINTMENT_NOT_FOUND", "התור לא נמצא.");
      if (appointment.status !== "CONFIRMED" && appointment.status !== "PENDING") {
        throw new DomainError("STATUS_LOCKED", "אי אפשר לבטל תור שכבר התחיל.");
      }
      const business = await requireBusiness(repos, appointment.businessId);
      const decision = canCancelAppointment({
        startsAt: appointment.startsAt,
        now: new Date(),
        policy: business.policy,
      });
      if (!decision.allowed) throw new DomainError("TOO_LATE", decision.reason ?? "מאוחר מדי לבטל.");
      await repos.appointments.update(appointment.id, { status: "CANCELLED" });
      const names = await namesFor(appointment);
      await notify({
        businessId: business.id,
        appointmentId: appointment.id,
        customerId: appointment.customerId,
        kind: "CANCELLATION",
        ...names,
        startsAt: appointment.startsAt,
        timeZone: business.timezone,
        businessName: business.name,
        token: appointment.manageToken,
        origin: input.origin,
        summary: "הלקוח ביטל",
      });
    },

    async guestReschedule(input: { token: string; startsAt: Date; origin?: string }): Promise<void> {
      const appointment = await repos.appointments.findByManageToken(input.token);
      if (!appointment) throw new DomainError("APPOINTMENT_NOT_FOUND", "התור לא נמצא.");
      if (appointment.status !== "CONFIRMED" && appointment.status !== "PENDING") {
        throw new DomainError("STATUS_LOCKED", "אי אפשר להעביר תור שכבר התחיל.");
      }
      const business = await requireBusiness(repos, appointment.businessId);
      const decision = canCancelAppointment({
        startsAt: appointment.startsAt,
        now: new Date(),
        policy: business.policy,
      });
      if (!decision.allowed) throw new DomainError("TOO_LATE", decision.reason ?? "מאוחר מדי לשנות.");
      await moveAppointment(appointment.id, input.startsAt, appointment.employeeId, input.origin, "הלקוח שינה מועד", false);
    },

    async setStatus(input: {
      businessId: string;
      appointmentId: string;
      status: AppointmentStatus;
      late?: boolean;
      origin?: string;
    }): Promise<void> {
      const appointment = await requireAppointment(input.businessId, input.appointmentId);
      if (!allowedTransitions(appointment.status).includes(input.status)) {
        throw new DomainError("STATUS_LOCKED", "אי אפשר לעבור לסטטוס הזה.");
      }
      await repos.appointments.update(appointment.id, {
        status: input.status,
        late: input.late ?? appointment.late,
      });
      const business = await requireBusiness(repos, appointment.businessId);
      const names = await namesFor(appointment);
      const labels: Record<AppointmentStatus, string> = {
        PENDING: "ממתין",
        CONFIRMED: "מאושר",
        CHECKED_IN: input.late ? "צ'ק-אין באיחור" : "צ'ק-אין",
        IN_SERVICE: "בטיפול",
        COMPLETED: "הושלם",
        CANCELLED: "בוטל",
        NO_SHOW: "לא הגיע",
      };
      if (input.status === "CANCELLED" || input.status === "CONFIRMED") {
        await notify({
          businessId: business.id,
          appointmentId: appointment.id,
          customerId: appointment.customerId,
          kind: input.status === "CANCELLED" ? "CANCELLATION" : "CONFIRMATION",
          ...names,
          startsAt: appointment.startsAt,
          timeZone: business.timezone,
          businessName: business.name,
          token: appointment.manageToken,
          origin: input.origin,
          summary: labels[input.status],
        });
        return;
      }
      await repos.logs.create({
        businessId: business.id,
        appointmentId: appointment.id,
        summary: labels[input.status],
      });
    },

    async markLate(input: { businessId: string; appointmentId: string }): Promise<void> {
      const appointment = await requireAppointment(input.businessId, input.appointmentId);
      if (appointment.status === "CONFIRMED") {
        await repos.appointments.update(appointment.id, { status: "CHECKED_IN", late: true });
      } else if (appointment.status === "CHECKED_IN" || appointment.status === "IN_SERVICE") {
        await repos.appointments.update(appointment.id, { late: true });
      } else {
        throw new DomainError("STATUS_LOCKED", "אי אפשר לסמן איחור בסטטוס הזה.");
      }
      await repos.logs.create({
        businessId: input.businessId,
        appointmentId: appointment.id,
        summary: "סומן איחור",
      });
    },

    async reschedule(input: {
      businessId: string;
      appointmentId: string;
      startsAt: Date;
      employeeId?: string;
      origin?: string;
    }): Promise<void> {
      await requireAppointment(input.businessId, input.appointmentId);
      await moveAppointment(input.appointmentId, input.startsAt, input.employeeId, input.origin, "הצוות שינה מועד", true);
    },

    async bookManual(input: {
      businessId: string;
      employeeId: string;
      serviceId: string;
      startsAt: Date;
      addonIds?: string[];
      channel: BookingChannel;
      status?: AppointmentStatus;
      customer: CustomerDetails;
      origin?: string;
    }): Promise<{ appointmentId: string }> {
      const business = await requireBusiness(repos, input.businessId);
      assertDateAllowed(business.timezone, business.policy.maxAdvanceDays, input.startsAt);
      const quoted = await quoteSlots(repos, {
        businessId: input.businessId,
        employeeId: input.employeeId,
        serviceId: input.serviceId,
        date: civilDateInZone(input.startsAt, business.timezone),
        addonIds: input.addonIds,
        ignoreNotice: true,
      });
      const windows = await repos.availability.listForEmployee(input.employeeId);
      const occupancyMinutes = quoted.durationMinutes + quoted.bufferMinutes;
      assertFitsWindow({
        startsAt: input.startsAt,
        occupancyMinutes,
        timeZone: business.timezone,
        windows,
      });
      const occupiedUntil = new Date(input.startsAt.getTime() + occupancyMinutes * 60_000);
      const slot = { startsAt: input.startsAt, endsAt: occupiedUntil };
      assertNoOverlap(slot, await busyFor(input.employeeId, input.startsAt, business.timezone));
      if (minuteOfDayInZone(input.startsAt, business.timezone) + occupancyMinutes > 24 * 60) {
        throw new DomainError("OUTSIDE_HOURS", "התור נגמר אחרי חצות.");
      }

      const customer = await matchCustomer(input.businessId, input.customer);
      const status = input.status ?? (input.channel === "WALK_IN" ? "CHECKED_IN" : "CONFIRMED");
      const appointment = await repos.appointments.create({
        businessId: input.businessId,
        employeeId: input.employeeId,
        serviceId: input.serviceId,
        customerId: customer.id,
        startsAt: input.startsAt,
        endsAt: occupiedUntil,
        status,
        channel: input.channel,
        priceCents: quoted.priceCents,
        durationMinutes: quoted.durationMinutes,
        bufferMinutes: quoted.bufferMinutes,
        manageToken: createToken(),
        addons: quoted.addons,
        notes: input.customer.notes?.trim() || null,
      });
      await repos.payments.create({
        businessId: input.businessId,
        appointmentId: appointment.id,
        method: "OTHER",
        status: "PENDING",
        amountCents: quoted.priceCents,
        note: "לתשלום במספרה",
      });
      const names = await namesFor(appointment);
      await notify({
        businessId: input.businessId,
        appointmentId: appointment.id,
        customerId: customer.id,
        kind: "CONFIRMATION",
        ...names,
        startsAt: appointment.startsAt,
        timeZone: business.timezone,
        businessName: business.name,
        token: appointment.manageToken,
        origin: input.origin,
        summary: input.channel === "WALK_IN" ? "נקלט לקוח מזדמן" : "נקבע ידנית",
      });
      return { appointmentId: appointment.id };
    },

    async recordPayment(input: {
      businessId: string;
      appointmentId: string;
      method: PaymentMethod;
      amountCents?: number;
      note?: string | null;
    }): Promise<void> {
      const appointment = await requireAppointment(input.businessId, input.appointmentId);
      const amount = input.amountCents ?? appointment.priceCents;
      if (amount < 0) throw new DomainError("PAYMENT_INVALID", "סכום לא תקין.");
      const existing = await repos.payments.listByAppointment(appointment.id);
      const pending = existing.find((payment) => payment.status === "PENDING");
      const note = input.note?.trim() || null;
      if (pending) {
        await repos.payments.update(pending.id, { method: input.method, status: "PAID", amountCents: amount, note });
      } else {
        await repos.payments.create({
          businessId: input.businessId,
          appointmentId: appointment.id,
          method: input.method,
          status: "PAID",
          amountCents: amount,
          note,
        });
      }
      await repos.logs.create({
        businessId: input.businessId,
        appointmentId: appointment.id,
        summary: "נרשם תשלום",
      });
    },

    async refundPayment(input: { businessId: string; paymentId: string; amountCents?: number }): Promise<void> {
      const payment = await repos.payments.findById(input.paymentId);
      if (!payment || payment.businessId !== input.businessId) {
        throw new DomainError("PAYMENT_NOT_FOUND", "התשלום לא נמצא.");
      }
      if (payment.status !== "PAID") throw new DomainError("PAYMENT_LOCKED", "אפשר להחזיר רק תשלום שנגבה.");
      const remaining = payment.amountCents - payment.refundedCents;
      const amount = input.amountCents ?? remaining;
      if (amount <= 0 || amount > remaining) throw new DomainError("PAYMENT_INVALID", "סכום ההחזר לא תקין.");
      const refundedCents = payment.refundedCents + amount;
      await repos.payments.update(payment.id, {
        refundedCents,
        status: refundedCents >= payment.amountCents ? "REFUNDED" : "PAID",
      });
      await repos.logs.create({
        businessId: input.businessId,
        appointmentId: payment.appointmentId,
        summary: "נרשם החזר",
      });
    },

    async saveService(input: {
      id?: string;
      businessId: string;
      name: string;
      description: string | null;
      durationMinutes: number;
      priceCents: number;
      active: boolean;
    }): Promise<{ id: string }> {
      await requireBusiness(repos, input.businessId);
      validateOffer(input);
      if (!input.id) {
        const created = await repos.services.create(input);
        return { id: created.id };
      }
      const current = await repos.services.findById(input.id);
      if (!current || current.businessId !== input.businessId) {
        throw new DomainError("SERVICE_NOT_FOUND", "השירות לא נמצא.");
      }
      const saved = await repos.services.update(input.id, input);
      return { id: saved.id };
    },

    async saveAddon(input: {
      id?: string;
      businessId: string;
      name: string;
      description: string | null;
      durationMinutes: number;
      priceCents: number;
      active: boolean;
    }): Promise<{ id: string }> {
      await requireBusiness(repos, input.businessId);
      validateOffer(input);
      if (!input.id) {
        const created = await repos.addons.create(input);
        return { id: created.id };
      }
      const current = await repos.addons.findById(input.id);
      if (!current || current.businessId !== input.businessId) {
        throw new DomainError("ADDON_NOT_FOUND", "התוספת לא נמצאה.");
      }
      const saved = await repos.addons.update(input.id, input);
      return { id: saved.id };
    },

    async saveEmployee(input: {
      id?: string;
      businessId: string;
      name: string;
      title: string | null;
      bio: string | null;
      active: boolean;
      serviceIds: string[];
    }): Promise<{ id: string }> {
      await requireBusiness(repos, input.businessId);
      if (input.name.trim().length < 2) throw new DomainError("EMPLOYEE_INVALID", "הזינו שם.");
      const services = await repos.services.listByBusiness(input.businessId, { includeInactive: true });
      if (input.serviceIds.some((id) => !services.some((service) => service.id === id))) {
        throw new DomainError("SERVICE_NOT_FOUND", "שירות לא מוכר.");
      }
      const saved = input.id
        ? await (async () => {
            const current = await repos.employees.findById(input.id as string);
            if (!current || current.businessId !== input.businessId) {
              throw new DomainError("EMPLOYEE_NOT_FOUND", "איש הצוות לא נמצא.");
            }
            return repos.employees.update(current.id, input);
          })()
        : await repos.employees.create(input);
      await repos.employees.setServiceIds(saved.id, input.serviceIds);
      return { id: saved.id };
    },

    async saveHours(input: {
      businessId: string;
      employeeId: string;
      windows: Array<{ dayOfWeek: number; startMinute: number; endMinute: number }>;
    }): Promise<void> {
      const employee = await repos.employees.findById(input.employeeId);
      if (!employee || employee.businessId !== input.businessId) {
        throw new DomainError("EMPLOYEE_NOT_FOUND", "איש הצוות לא נמצא.");
      }
      for (const window of input.windows) {
        if (window.startMinute < 0 || window.endMinute > 24 * 60 || window.startMinute >= window.endMinute) {
          throw new DomainError("HOURS_INVALID", "שעות המשמרת לא תקינות.");
        }
      }
      await repos.availability.replaceForEmployee(employee.id, input.windows);
    },

    async addTimeOff(input: {
      businessId: string;
      employeeId: string;
      startsAt: Date;
      endsAt: Date;
      reason?: string | null;
    }): Promise<void> {
      const employee = await repos.employees.findById(input.employeeId);
      if (!employee || employee.businessId !== input.businessId) {
        throw new DomainError("EMPLOYEE_NOT_FOUND", "איש הצוות לא נמצא.");
      }
      if (input.endsAt <= input.startsAt) throw new DomainError("TIME_OFF_INVALID", "סוף ההיעדרות צריך להיות אחרי ההתחלה.");
      const appointments = await repos.appointments.listOverlapping(employee.id, input.startsAt, input.endsAt);
      const blocking = appointments.filter((appointment) => blocksAvailability(appointment.status));
      if (blocking.length > 0) {
        throw new DomainError("TIME_OFF_CONFLICT", "יש תורים בטווח הזה. קודם מעבירים אותם.");
      }
      await repos.timeOff.create({
        employeeId: employee.id,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        reason: input.reason?.trim() || null,
      });
    },

    async removeTimeOff(input: { businessId: string; timeOffId: string }): Promise<void> {
      const timeOff = await repos.timeOff.findById(input.timeOffId);
      if (!timeOff) throw new DomainError("TIME_OFF_NOT_FOUND", "ההיעדרות לא נמצאה.");
      const employee = await repos.employees.findById(timeOff.employeeId);
      if (!employee || employee.businessId !== input.businessId) {
        throw new DomainError("TIME_OFF_NOT_FOUND", "ההיעדרות לא נמצאה.");
      }
      await repos.timeOff.remove(timeOff.id);
    },

    async savePolicy(input: { businessId: string; policy: BookingPolicy }): Promise<void> {
      validatePolicy(input.policy);
      await repos.businesses.update(input.businessId, { policy: input.policy });
    },

    async saveProfile(input: {
      businessId: string;
      phone: string | null;
      email: string | null;
      address: string | null;
    }): Promise<void> {
      await repos.businesses.update(input.businessId, input);
    },

    async saveCustomer(input: {
      businessId: string;
      customerId: string;
      name: string;
      email: string | null;
      phone: string | null;
      notes: string | null;
    }): Promise<void> {
      const customer = await repos.customers.findById(input.customerId);
      if (!customer || customer.businessId !== input.businessId) {
        throw new DomainError("CUSTOMER_NOT_FOUND", "הלקוח לא נמצא.");
      }
      if (input.name.trim().length < 2) throw new DomainError("CUSTOMER_INVALID", "הזינו שם.");
      await repos.customers.update(customer.id, {
        name: input.name.trim(),
        email: input.email?.trim().toLowerCase() || null,
        phone: input.phone?.trim() || null,
        notes: input.notes?.trim() || null,
      });
    },

    async sendDueReminders(input: { businessId: string; origin?: string; now?: Date }): Promise<number> {
      const business = await requireBusiness(repos, input.businessId);
      const now = input.now ?? new Date();
      const lead = business.policy.reminderLeadMinutes * 60_000;
      const appointments = await repos.appointments.listByBusiness(business.id);
      const messages = await repos.messages.listByBusiness(business.id);
      let sent = 0;
      for (const appointment of appointments) {
        if (appointment.status !== "CONFIRMED" && appointment.status !== "PENDING") continue;
        const until = appointment.startsAt.getTime() - now.getTime();
        if (until <= 0 || until > lead) continue;
        if (messages.some((message) => message.appointmentId === appointment.id && message.kind === "REMINDER")) {
          continue;
        }
        const names = await namesFor(appointment);
        await notify({
          businessId: business.id,
          appointmentId: appointment.id,
          customerId: appointment.customerId,
          kind: "REMINDER",
          ...names,
          startsAt: appointment.startsAt,
          timeZone: business.timezone,
          businessName: business.name,
          token: appointment.manageToken,
          origin: input.origin,
          summary: "נשלחה תזכורת",
        });
        sent += 1;
      }
      return sent;
    },
  };

  async function requireAppointment(businessId: string, appointmentId: string) {
    const appointment = await repos.appointments.findById(appointmentId);
    if (!appointment || appointment.businessId !== businessId) {
      throw new DomainError("APPOINTMENT_NOT_FOUND", "התור לא נמצא.");
    }
    return appointment;
  }

  async function moveAppointment(
    appointmentId: string,
    startsAt: Date,
    employeeId: string | undefined,
    origin: string | undefined,
    summary: string,
    ignoreNotice: boolean,
  ) {
    const appointment = await repos.appointments.findById(appointmentId);
    if (!appointment) throw new DomainError("APPOINTMENT_NOT_FOUND", "התור לא נמצא.");
    if (!["PENDING", "CONFIRMED", "CHECKED_IN"].includes(appointment.status)) {
      throw new DomainError("STATUS_LOCKED", "אי אפשר להעביר תור בסטטוס הזה.");
    }
    const business = await requireBusiness(repos, appointment.businessId);
    const nextEmployee = employeeId ?? appointment.employeeId;
    assertDateAllowed(business.timezone, business.policy.maxAdvanceDays, startsAt);
    const quoted = await quoteSlots(repos, {
      businessId: business.id,
      employeeId: nextEmployee,
      serviceId: appointment.serviceId,
      date: civilDateInZone(startsAt, business.timezone),
      lockedAddons: appointment.addons,
      excludeAppointmentId: appointment.id,
      ignoreNotice,
    });
    const slot = quoted.slots.find((item) => item.startsAt.getTime() === startsAt.getTime());
    if (!slot) throw new DomainError("SLOT_UNAVAILABLE", "השעה הזו לא פנויה.");
    const occupied = { startsAt: slot.startsAt, endsAt: slot.occupiedUntil };
    if (
      (await busyFor(nextEmployee, startsAt, business.timezone, appointment.id)).some((item) => overlaps(occupied, item))
    ) {
      throw new DomainError("SLOT_TAKEN", "השעה הזו נתפסה הרגע.");
    }
    await repos.appointments.update(appointment.id, {
      employeeId: nextEmployee,
      startsAt: slot.startsAt,
      endsAt: slot.occupiedUntil,
      durationMinutes: quoted.durationMinutes,
      bufferMinutes: quoted.bufferMinutes,
      addons: appointment.addons,
    });
    const names = await namesFor({
      serviceId: appointment.serviceId,
      employeeId: nextEmployee,
      addons: appointment.addons,
    });
    await notify({
      businessId: business.id,
      appointmentId: appointment.id,
      customerId: appointment.customerId,
      kind: "RESCHEDULE",
      ...names,
      startsAt: slot.startsAt,
      timeZone: business.timezone,
      businessName: business.name,
      token: appointment.manageToken,
      origin,
      summary,
    });
  }
}

function validateOffer(input: { name: string; durationMinutes: number; priceCents: number }): void {
  if (input.name.trim().length < 2) throw new DomainError("OFFER_INVALID", "הזינו שם.");
  if (input.durationMinutes < 5 || input.durationMinutes > 8 * 60) {
    throw new DomainError("OFFER_INVALID", "משך השירות צריך להיות בין 5 דקות ל-8 שעות.");
  }
  if (input.priceCents < 0) throw new DomainError("OFFER_INVALID", "מחיר לא תקין.");
}

function validatePolicy(policy: BookingPolicy): void {
  const bounds: Array<[number, number, number, string]> = [
    [policy.minimumNoticeMinutes, 0, 7 * 24 * 60, "הודעה מראש"],
    [policy.cancellationNoticeMinutes, 0, 14 * 24 * 60, "חלון ביטול"],
    [policy.slotIntervalMinutes, 5, 120, "מרווח תורים"],
    [policy.maxAdvanceDays, 1, 365, "חלון הזמנות"],
    [policy.bufferMinutes, 0, 120, "חיץ בין תורים"],
    [policy.reminderLeadMinutes, 0, 14 * 24 * 60, "תזכורת"],
  ];
  for (const [value, min, max, label] of bounds) {
    if (!Number.isInteger(value) || value < min || value > max) {
      throw new DomainError("POLICY_INVALID", `${label} מחוץ לטווח.`);
    }
  }
}
