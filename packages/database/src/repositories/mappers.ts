import type {
  Addon,
  Appointment,
  AppointmentAddon,
  AppointmentLog,
  AppointmentStatus,
  BookingChannel,
  BookingEvent,
  BookingEventKind,
  Business,
  Customer,
  Employee,
  MessageKind,
  MessageStatus,
  OutboundMessage,
  Payment,
  PaymentMethod,
  PaymentStatus,
  Service,
  TimeOff,
  WaitlistEntry,
  WaitlistStatus,
  WeeklyWindow,
} from "@barbershop/core";
import type { Prisma } from "../generated/prisma/client";

export function toBusiness(record: Prisma.BusinessGetPayload<object>): Business {
  return {
    id: record.id,
    slug: record.slug,
    name: record.name,
    timezone: record.timezone,
    phone: record.phone,
    email: record.email,
    address: record.address,
    policy: {
      minimumNoticeMinutes: record.minimumNoticeMinutes,
      cancellationNoticeMinutes: record.cancellationNoticeMinutes,
      slotIntervalMinutes: record.slotIntervalMinutes,
      maxAdvanceDays: record.maxAdvanceDays,
      bufferMinutes: record.bufferMinutes,
      reminderLeadMinutes: record.reminderLeadMinutes,
    },
  };
}

export function toEmployee(record: Prisma.EmployeeGetPayload<object>): Employee {
  return {
    id: record.id,
    businessId: record.businessId,
    userId: record.userId,
    name: record.name,
    title: record.title,
    bio: record.bio,
    active: record.active,
  };
}

export function toService(record: Prisma.ServiceGetPayload<object>): Service {
  return {
    id: record.id,
    businessId: record.businessId,
    name: record.name,
    description: record.description,
    durationMinutes: record.durationMinutes,
    priceCents: record.priceCents,
    active: record.active,
  };
}

export function toAddon(record: Prisma.AddonGetPayload<object>): Addon {
  return {
    id: record.id,
    businessId: record.businessId,
    name: record.name,
    description: record.description,
    durationMinutes: record.durationMinutes,
    priceCents: record.priceCents,
    active: record.active,
  };
}

export function toCustomer(record: Prisma.CustomerGetPayload<object>): Customer {
  return {
    id: record.id,
    businessId: record.businessId,
    name: record.name,
    email: record.email,
    phone: record.phone,
    notes: record.notes,
    createdAt: record.createdAt,
  };
}

export function toWindow(record: Prisma.AvailabilityWindowGetPayload<object>): WeeklyWindow {
  return {
    id: record.id,
    employeeId: record.employeeId,
    dayOfWeek: record.dayOfWeek,
    startMinute: record.startMinute,
    endMinute: record.endMinute,
  };
}

export function toTimeOff(record: Prisma.TimeOffGetPayload<object>): TimeOff {
  return {
    id: record.id,
    employeeId: record.employeeId,
    startsAt: record.startsAt,
    endsAt: record.endsAt,
    reason: record.reason,
  };
}

function parseAddons(value: Prisma.JsonValue): AppointmentAddon[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const record = item as Record<string, Prisma.JsonValue>;
    if (typeof record.id !== "string" || typeof record.name !== "string") return [];
    return [
      {
        id: record.id,
        name: record.name,
        durationMinutes: Number(record.durationMinutes),
        priceCents: Number(record.priceCents),
      },
    ];
  });
}

export function toAppointment(record: Prisma.AppointmentGetPayload<object>): Appointment {
  return {
    id: record.id,
    businessId: record.businessId,
    employeeId: record.employeeId,
    serviceId: record.serviceId,
    customerId: record.customerId,
    startsAt: record.startsAt,
    endsAt: record.endsAt,
    status: record.status as AppointmentStatus,
    channel: record.channel as BookingChannel,
    priceCents: record.priceCents,
    durationMinutes: record.durationMinutes,
    bufferMinutes: record.bufferMinutes,
    manageToken: record.manageToken,
    late: record.late,
    addons: parseAddons(record.addons),
    notes: record.notes,
    createdAt: record.createdAt,
  };
}

export function toPayment(record: Prisma.PaymentGetPayload<object>): Payment {
  return {
    id: record.id,
    businessId: record.businessId,
    appointmentId: record.appointmentId,
    method: record.method as PaymentMethod,
    status: record.status as PaymentStatus,
    amountCents: record.amountCents,
    refundedCents: record.refundedCents,
    note: record.note,
    createdAt: record.createdAt,
  };
}

export function toWaitlist(record: Prisma.WaitlistEntryGetPayload<object>): WaitlistEntry {
  return {
    id: record.id,
    businessId: record.businessId,
    customerId: record.customerId,
    serviceId: record.serviceId,
    employeeId: record.employeeId,
    notes: record.notes,
    status: record.status as WaitlistStatus,
    createdAt: record.createdAt,
  };
}

export function toMessage(record: Prisma.OutboundMessageGetPayload<object>): OutboundMessage {
  return {
    id: record.id,
    businessId: record.businessId,
    appointmentId: record.appointmentId,
    kind: record.kind as MessageKind,
    status: record.status as MessageStatus,
    recipient: record.recipient,
    subject: record.subject,
    body: record.body,
    createdAt: record.createdAt,
  };
}

export function toBookingEvent(record: Prisma.BookingEventGetPayload<object>): BookingEvent {
  return {
    id: record.id,
    businessId: record.businessId,
    kind: record.kind as BookingEventKind,
    createdAt: record.createdAt,
  };
}

export function toLog(record: Prisma.AppointmentLogGetPayload<object>): AppointmentLog {
  return {
    id: record.id,
    businessId: record.businessId,
    appointmentId: record.appointmentId,
    summary: record.summary,
    createdAt: record.createdAt,
  };
}
