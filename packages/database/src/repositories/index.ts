import {
  DomainError,
  blockingStatuses,
  type CreateAppointmentInput,
  type CreateCustomerInput,
  type Repositories,
} from "@barbershop/core";
import type { Prisma } from "../generated/prisma/client";
import type { PrismaClient } from "../client";
import {
  toAddon,
  toAppointment,
  toBookingEvent,
  toBusiness,
  toCustomer,
  toEmployee,
  toLog,
  toMessage,
  toPayment,
  toService,
  toTimeOff,
  toWaitlist,
  toWindow,
} from "./mappers";

function missing(): never {
  throw new DomainError("NOT_FOUND", "הרשומה לא נמצאה.");
}

export function createRepositories(db: PrismaClient): Repositories {
  return {
    businesses: {
      async findById(id) {
        const record = await db.business.findUnique({ where: { id } });
        return record ? toBusiness(record) : null;
      },
      async findBySlug(slug) {
        const record = await db.business.findUnique({ where: { slug } });
        return record ? toBusiness(record) : null;
      },
      async update(id, patch) {
        const record = await db.business.update({
          where: { id },
          data: {
            phone: patch.phone,
            email: patch.email,
            address: patch.address,
            minimumNoticeMinutes: patch.policy?.minimumNoticeMinutes,
            cancellationNoticeMinutes: patch.policy?.cancellationNoticeMinutes,
            slotIntervalMinutes: patch.policy?.slotIntervalMinutes,
            maxAdvanceDays: patch.policy?.maxAdvanceDays,
            bufferMinutes: patch.policy?.bufferMinutes,
            reminderLeadMinutes: patch.policy?.reminderLeadMinutes,
          },
        });
        return toBusiness(record);
      },
    },
    employees: {
      async listByBusiness(businessId, options) {
        const records = await db.employee.findMany({
          where: { businessId, ...(options?.includeInactive ? {} : { active: true }) },
          orderBy: { name: "asc" },
        });
        return records.map(toEmployee);
      },
      async findById(id) {
        const record = await db.employee.findUnique({ where: { id } });
        return record ? toEmployee(record) : null;
      },
      async listServiceIds(employeeId) {
        const records = await db.employeeService.findMany({
          where: { employeeId },
          select: { serviceId: true },
        });
        return records.map((record) => record.serviceId);
      },
      async create(input) {
        const record = await db.employee.create({
          data: {
            businessId: input.businessId,
            name: input.name,
            title: input.title,
            bio: input.bio,
            active: input.active,
          },
        });
        return toEmployee(record);
      },
      async update(id, patch) {
        const record = await db.employee.update({
          where: { id },
          data: {
            name: patch.name,
            title: patch.title,
            bio: patch.bio,
            active: patch.active,
          },
        });
        return toEmployee(record);
      },
      async setServiceIds(employeeId, serviceIds) {
        await db.employeeService.deleteMany({ where: { employeeId } });
        if (serviceIds.length > 0) {
          await db.employeeService.createMany({
            data: serviceIds.map((serviceId) => ({ employeeId, serviceId })),
          });
        }
      },
    },
    services: {
      async listByBusiness(businessId, options) {
        const records = await db.service.findMany({
          where: { businessId, ...(options?.includeInactive ? {} : { active: true }) },
          orderBy: { name: "asc" },
        });
        return records.map(toService);
      },
      async findById(id) {
        const record = await db.service.findUnique({ where: { id } });
        return record ? toService(record) : null;
      },
      async create(input) {
        const record = await db.service.create({ data: input });
        return toService(record);
      },
      async update(id, patch) {
        const record = await db.service.update({ where: { id }, data: patch });
        return toService(record);
      },
    },
    addons: {
      async listByBusiness(businessId, options) {
        const records = await db.addon.findMany({
          where: { businessId, ...(options?.includeInactive ? {} : { active: true }) },
          orderBy: { name: "asc" },
        });
        return records.map(toAddon);
      },
      async findById(id) {
        const record = await db.addon.findUnique({ where: { id } });
        return record ? toAddon(record) : null;
      },
      async create(input) {
        const record = await db.addon.create({ data: input });
        return toAddon(record);
      },
      async update(id, patch) {
        const record = await db.addon.update({ where: { id }, data: patch });
        return toAddon(record);
      },
    },
    customers: {
      async listByBusiness(businessId) {
        const records = await db.customer.findMany({
          where: { businessId },
          orderBy: { createdAt: "desc" },
        });
        return records.map(toCustomer);
      },
      async findById(id) {
        const record = await db.customer.findUnique({ where: { id } });
        return record ? toCustomer(record) : null;
      },
      async findByEmail(businessId, email) {
        const record = await db.customer.findFirst({
          where: { businessId, email: { equals: email, mode: "insensitive" } },
        });
        return record ? toCustomer(record) : null;
      },
      async findByPhone(businessId, phone) {
        const record = await db.customer.findFirst({
          where: { businessId, phone },
        });
        return record ? toCustomer(record) : null;
      },
      async create(input: CreateCustomerInput) {
        const record = await db.customer.create({
          data: {
            businessId: input.businessId,
            name: input.name,
            email: input.email ?? null,
            phone: input.phone ?? null,
            notes: input.notes ?? null,
          },
        });
        return toCustomer(record);
      },
      async update(id, patch) {
        const record = await db.customer.update({ where: { id }, data: patch });
        return toCustomer(record);
      },
    },
    availability: {
      async listForEmployee(employeeId) {
        const records = await db.availabilityWindow.findMany({
          where: { employeeId },
          orderBy: [{ dayOfWeek: "asc" }, { startMinute: "asc" }],
        });
        return records.map(toWindow);
      },
      async replaceForEmployee(employeeId, windows) {
        await db.availabilityWindow.deleteMany({ where: { employeeId } });
        if (windows.length > 0) {
          await db.availabilityWindow.createMany({
            data: windows.map((window) => ({ employeeId, ...window })),
          });
        }
        return this.listForEmployee(employeeId);
      },
    },
    timeOff: {
      async listForEmployee(employeeId) {
        const records = await db.timeOff.findMany({
          where: { employeeId },
          orderBy: { startsAt: "asc" },
        });
        return records.map(toTimeOff);
      },
      async listForEmployees(employeeIds) {
        if (employeeIds.length === 0) return [];
        const records = await db.timeOff.findMany({
          where: { employeeId: { in: employeeIds } },
          orderBy: { startsAt: "asc" },
        });
        return records.map(toTimeOff);
      },
      async findById(id) {
        const record = await db.timeOff.findUnique({ where: { id } });
        return record ? toTimeOff(record) : null;
      },
      async create(input) {
        const record = await db.timeOff.create({
          data: {
            employeeId: input.employeeId,
            startsAt: input.startsAt,
            endsAt: input.endsAt,
            reason: input.reason ?? null,
          },
        });
        return toTimeOff(record);
      },
      async remove(id) {
        await db.timeOff.delete({ where: { id } });
      },
    },
    appointments: {
      async listByBusiness(businessId) {
        const records = await db.appointment.findMany({
          where: { businessId },
          orderBy: { startsAt: "asc" },
        });
        return records.map(toAppointment);
      },
      async listOverlapping(employeeId, from, to, options) {
        const records = await db.appointment.findMany({
          where: {
            employeeId,
            status: { in: blockingStatuses },
            startsAt: { lt: to },
            endsAt: { gt: from },
            ...(options?.excludeId ? { id: { not: options.excludeId } } : {}),
          },
          orderBy: { startsAt: "asc" },
        });
        return records.map(toAppointment);
      },
      async findById(id) {
        const record = await db.appointment.findUnique({ where: { id } });
        return record ? toAppointment(record) : null;
      },
      async findByManageToken(token) {
        const record = await db.appointment.findUnique({ where: { manageToken: token } });
        return record ? toAppointment(record) : null;
      },
      async create(input: CreateAppointmentInput) {
        const conflict = await db.appointment.findFirst({
          where: {
            employeeId: input.employeeId,
            status: { in: blockingStatuses },
            startsAt: { lt: input.endsAt },
            endsAt: { gt: input.startsAt },
          },
        });
        if (conflict) throw new DomainError("SLOT_TAKEN", "השעה הזו נתפסה הרגע.");

        const record = await db.appointment.create({
          data: {
            businessId: input.businessId,
            employeeId: input.employeeId,
            serviceId: input.serviceId,
            customerId: input.customerId,
            startsAt: input.startsAt,
            endsAt: input.endsAt,
            status: input.status ?? "CONFIRMED",
            channel: input.channel ?? "ONLINE",
            priceCents: input.priceCents ?? 0,
            durationMinutes: input.durationMinutes ?? 0,
            bufferMinutes: input.bufferMinutes ?? 0,
            manageToken: input.manageToken,
            late: input.late ?? false,
            addons: (input.addons ?? []) as unknown as Prisma.InputJsonValue,
            notes: input.notes ?? null,
          },
        });
        return toAppointment(record);
      },
      async update(id, patch) {
        const existing = await db.appointment.findUnique({ where: { id } });
        if (!existing) missing();
        const record = await db.appointment.update({
          where: { id },
          data: {
            employeeId: patch.employeeId,
            serviceId: patch.serviceId,
            startsAt: patch.startsAt,
            endsAt: patch.endsAt,
            status: patch.status,
            priceCents: patch.priceCents,
            durationMinutes: patch.durationMinutes,
            bufferMinutes: patch.bufferMinutes,
            late: patch.late,
            notes: patch.notes,
            addons: patch.addons ? (patch.addons as unknown as Prisma.InputJsonValue) : undefined,
          },
        });
        return toAppointment(record);
      },
    },
    payments: {
      async listByBusiness(businessId) {
        const records = await db.payment.findMany({
          where: { businessId },
          orderBy: { createdAt: "desc" },
        });
        return records.map(toPayment);
      },
      async listByAppointment(appointmentId) {
        const records = await db.payment.findMany({
          where: { appointmentId },
          orderBy: { createdAt: "asc" },
        });
        return records.map(toPayment);
      },
      async findById(id) {
        const record = await db.payment.findUnique({ where: { id } });
        return record ? toPayment(record) : null;
      },
      async create(input) {
        const record = await db.payment.create({
          data: {
            businessId: input.businessId,
            appointmentId: input.appointmentId,
            method: input.method,
            status: input.status,
            amountCents: input.amountCents,
            refundedCents: input.refundedCents ?? 0,
            note: input.note ?? null,
          },
        });
        return toPayment(record);
      },
      async update(id, patch) {
        const record = await db.payment.update({ where: { id }, data: patch });
        return toPayment(record);
      },
    },
    waitlist: {
      async listByBusiness(businessId) {
        const records = await db.waitlistEntry.findMany({
          where: { businessId },
          orderBy: { createdAt: "desc" },
        });
        return records.map(toWaitlist);
      },
      async findById(id) {
        const record = await db.waitlistEntry.findUnique({ where: { id } });
        return record ? toWaitlist(record) : null;
      },
      async create(input) {
        const record = await db.waitlistEntry.create({
          data: {
            businessId: input.businessId,
            customerId: input.customerId,
            serviceId: input.serviceId,
            employeeId: input.employeeId ?? null,
            notes: input.notes ?? null,
            status: input.status ?? "OPEN",
          },
        });
        return toWaitlist(record);
      },
      async update(id, patch) {
        const record = await db.waitlistEntry.update({ where: { id }, data: patch });
        return toWaitlist(record);
      },
    },
    messages: {
      async listByBusiness(businessId) {
        const records = await db.outboundMessage.findMany({
          where: { businessId },
          orderBy: { createdAt: "desc" },
        });
        return records.map(toMessage);
      },
      async listByAppointment(appointmentId) {
        const records = await db.outboundMessage.findMany({
          where: { appointmentId },
          orderBy: { createdAt: "asc" },
        });
        return records.map(toMessage);
      },
      async create(input) {
        const record = await db.outboundMessage.create({ data: input });
        return toMessage(record);
      },
    },
    bookingEvents: {
      async listByBusiness(businessId) {
        const records = await db.bookingEvent.findMany({
          where: { businessId },
          orderBy: { createdAt: "asc" },
        });
        return records.map(toBookingEvent);
      },
      async create(input) {
        const record = await db.bookingEvent.create({ data: input });
        return toBookingEvent(record);
      },
    },
    logs: {
      async listByBusiness(businessId) {
        const records = await db.appointmentLog.findMany({
          where: { businessId },
          orderBy: { createdAt: "asc" },
        });
        return records.map(toLog);
      },
      async create(input) {
        const record = await db.appointmentLog.create({ data: input });
        return toLog(record);
      },
    },
  };
}

export type { Repositories };
