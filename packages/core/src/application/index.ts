import { randomUUID } from "node:crypto";
import { DenialError, ValidationError } from "../errors.js";
import type { Money } from "../money.js";
import { requireStaff } from "../modules/access/authorize.js";
import { listCandidateStarts } from "../modules/availability/candidates.js";
import { intervalFitsHours } from "../modules/availability/fit.js";
import { hoursForDate } from "../modules/availability/hours.js";
import type {
  AppointmentRecord,
  CorePorts,
} from "../ports/index.js";
import {
  addSeconds,
  formatLocalDate,
  zonedParts,
} from "../time.js";

import { accountUseCases } from "./accounts/index.js";
import { businessUseCases } from "./business/index.js";
import { catalogUseCases } from "./catalog/index.js";
import { effectiveTerms } from "./catalog/effective-terms.js";
import { assertSlotAndHorizon, assertText, weekdayOfLocalDate } from "./checks.js";
import { scheduleUseCases } from "./schedule/index.js";
import type { ApplicationBoundary, Quote } from "./types.js";

export type { ApplicationBoundary, Quote } from "./types.js";

const RECOVERY_TTL_MS = 60 * 60 * 1000;

const LOCAL_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export function createApplicationBoundary(ports: CorePorts): ApplicationBoundary {

  async function hoursAndClosures(businessId: string, workerId: string, localDate: string, weekday: number) {
    const weekly = await ports.store.listWorkingHours(workerId);
    const exception = await ports.store.getScheduleException(workerId, localDate);
    return {
      hours: hoursForDate(weekly, weekday, exception ? exception.intervals : undefined),
      closures: await ports.store.listClosures(businessId),
    };
  }

  async function quote(input: {
    businessId: string;
    workerId: string;
    serviceIds: string[];
    start: Date;
    excludeAppointmentId?: string;
    preserved?: ReadonlyMap<string, { price: Money; durationSeconds: number }>;
    timing?: "scheduled" | "unchanged" | "immediate";
  }): Promise<Quote> {
    const business = await ports.store.getBusiness(input.businessId);
    if (!business) {
      throw new ValidationError("business not found");
    }
    const terms = await effectiveTerms(ports.store, input.businessId, input.workerId, input.serviceIds, input.preserved);
    const end = addSeconds(input.start, terms.durationSeconds);
    assertSlotAndHorizon({
      start: input.start,
      now: ports.clock.now(),
      timeZone: business.timeZone,
      slotIntervalMinutes: business.slotIntervalMinutes,
      bookingHorizonDays: business.bookingHorizonDays,
      timing: input.timing,
    });
    const parts = zonedParts(input.start, business.timeZone);
    const schedule = await hoursAndClosures(input.businessId, input.workerId, formatLocalDate(parts), parts.weekday);
    const occupied = input.excludeAppointmentId
      ? (await ports.store.listConfirmedOccupancy(input.businessId))
          .filter((row) => row.workerId === input.workerId && row.appointmentId !== input.excludeAppointmentId)
          .map((row) => ({ workerId: row.workerId, start: row.start, end: row.end }))
      : await ports.store.listOccupancy(input.workerId);
    if (
      !intervalFitsHours({
        start: input.start,
        end,
        timeZone: business.timeZone,
        hours: schedule.hours,
        occupied,
        workerId: input.workerId,
        closures: schedule.closures,
      })
    ) {
      throw new ValidationError("time is not available");
    }
    return {
      businessId: input.businessId,
      workerId: input.workerId,
      start: input.start,
      end,
      currency: business.currency,
      items: terms.items,
    };
  }

  async function bookingActor(businessId: string, actorIdentityId: string, workerId: string): Promise<"staff" | "customer"> {
    const access = await ports.store.findStaffAccess(businessId, actorIdentityId);
    if (access && !access.revokedAt) {
      requireStaff(access, "book", workerId);
      return "staff";
    }
    if (await ports.identity.exists(actorIdentityId)) {
      return "customer";
    }
    throw new DenialError();
  }

  async function assertCanManage(actorIdentityId: string, appointment: AppointmentRecord, workerId: string | undefined): Promise<void> {
    const access = await ports.store.findStaffAccess(appointment.businessId, actorIdentityId);
    if (access && !access.revokedAt) {
      requireStaff(access, "book", workerId);
      return;
    }
    const customer = await ports.store.getCustomer(appointment.customerId);
    if (customer?.businessId === appointment.businessId && customer.userIdentityId === actorIdentityId) {
      return;
    }
    throw new DenialError();
  }

  async function resolveCustomer(input: {
    actor: "staff" | "customer";
    actorIdentityId: string;
    businessId: string;
    customerId: string | undefined;
    customerName: string | undefined;
    customerContact: string | undefined;
  }): Promise<string> {
    if (input.actor === "customer") {
      if (input.customerId) {
        const selected = await ports.store.getCustomer(input.customerId);
        if (!selected || selected.businessId !== input.businessId || selected.userIdentityId !== input.actorIdentityId) {
          throw new DenialError();
        }
        return selected.id;
      }
      const linked = await ports.store.listLinkedCustomers(input.businessId, input.actorIdentityId);
      if (linked.length > 1) {
        throw new ValidationError("select a customer");
      }
      if (linked[0]) {
        return linked[0].id;
      }
      const id = randomUUID();
      await ports.store.insertCustomer({
        id,
        businessId: input.businessId,
        name: assertText(input.customerName ?? "", "name"),
        contact: assertText(input.customerContact ?? "", "contact"),
        userIdentityId: input.actorIdentityId,
      });
      return id;
    }
    if (input.customerId) {
      const selected = await ports.store.getCustomer(input.customerId);
      if (!selected || selected.businessId !== input.businessId) {
        throw new ValidationError("customer unavailable");
      }
      return selected.id;
    }
    const id = randomUUID();
    await ports.store.insertCustomer({
      id,
      businessId: input.businessId,
      name: assertText(input.customerName ?? "", "name"),
      contact: assertText(input.customerContact ?? "", "contact"),
      userIdentityId: undefined,
    });
    return id;
  }

  async function writeRevision(input: {
    businessId: string;
    appointmentId: string;
    revisionId: string;
    revisionNumber: number;
    workerId: string;
    quoted: Quote;
  }): Promise<void> {
    await ports.store.deleteOccupancy(input.appointmentId);
    await ports.store.insertRevision({
      id: input.revisionId,
      businessId: input.businessId,
      appointmentId: input.appointmentId,
      revisionNumber: input.revisionNumber,
      workerId: input.workerId,
      scheduledStart: input.quoted.start,
      currency: input.quoted.currency,
    });
    let position = 1;
    for (const item of input.quoted.items) {
      await ports.store.insertAppointmentService({
        id: randomUUID(),
        businessId: input.businessId,
        revisionId: input.revisionId,
        serviceId: item.serviceId,
        position,
        agreedPrice: item.price,
        agreedDurationSeconds: item.durationSeconds,
      });
      position += 1;
    }
    await ports.store.setCurrentRevision(input.appointmentId, input.businessId, input.revisionId);
    await ports.store.insertOccupancy({
      appointmentId: input.appointmentId,
      businessId: input.businessId,
      workerId: input.workerId,
      start: input.quoted.start,
      end: input.quoted.end,
    });
  }

  return {
    ports,
    ...accountUseCases(ports),
    ...businessUseCases(ports),
    ...catalogUseCases(ports),
    ...scheduleUseCases(ports),
    async listAvailability(input) {
      const business = await ports.store.getBusiness(input.businessId);
      if (!business) {
        throw new ValidationError("business not found");
      }
      const terms = await effectiveTerms(ports.store, input.businessId, input.workerId, input.serviceIds);
      const weekday = weekdayOfLocalDate(business.timeZone, input.localDate);
      const schedule = await hoursAndClosures(input.businessId, input.workerId, input.localDate, weekday);
      const occupied = await ports.store.listOccupancy(input.workerId);
      const starts = listCandidateStarts({
        localDate: input.localDate,
        timeZone: business.timeZone,
        slotIntervalMinutes: business.slotIntervalMinutes,
        durationSeconds: terms.durationSeconds,
        hours: schedule.hours,
        occupied,
        workerId: input.workerId,
        now: ports.clock.now(),
        closures: schedule.closures,
      });
      return { starts };
    },
    quote,
    async book(input) {
      const channel = input.channel ?? "online";
      if (input.immediate && channel !== "walk_in") {
        throw new ValidationError("only a walk-in can start immediately");
      }
      return ports.unitOfWork.execute(async () => {
        const existing = await ports.store.findIdempotency(input.businessId, input.idempotencyKey);
        if (existing) {
          if (existing.command !== "book") {
            throw new ValidationError("idempotency key already used");
          }
          const appointment = await ports.store.getAppointment(existing.appointmentId);
          if (!appointment || appointment.businessId !== input.businessId) {
            throw new DenialError();
          }
          await assertCanManage(input.actorIdentityId, appointment, input.workerId);
          return { appointmentId: existing.appointmentId };
        }
        const actor = await bookingActor(input.businessId, input.actorIdentityId, input.workerId);
        if (actor === "customer" && channel !== "online") {
          throw new DenialError();
        }
        if (input.immediate && actor !== "staff") {
          throw new DenialError();
        }
        const start = input.immediate ? ports.clock.now() : input.start;
        if (!start) {
          throw new ValidationError("start is required");
        }
        const quoted = await quote({
          businessId: input.businessId,
          workerId: input.workerId,
          serviceIds: input.serviceIds,
          start,
          timing: input.immediate ? "immediate" : "scheduled",
        });
        const customerId = await resolveCustomer({
          actor,
          actorIdentityId: input.actorIdentityId,
          businessId: input.businessId,
          customerId: input.customerId,
          customerName: input.customerName,
          customerContact: input.customerContact,
        });
        const appointmentId = randomUUID();
        const revisionId = randomUUID();
        await ports.store.insertAppointment({
          id: appointmentId,
          businessId: input.businessId,
          customerId,
          channel,
          status: "confirmed",
          createdAt: ports.clock.now(),
        });
        await writeRevision({
          businessId: input.businessId,
          appointmentId,
          revisionId,
          revisionNumber: 1,
          workerId: input.workerId,
          quoted,
        });
        await ports.store.insertIdempotency({
          businessId: input.businessId,
          key: input.idempotencyKey,
          command: "book",
          appointmentId,
        });
        return { appointmentId };
      });
    },
    async amend(input) {
      return ports.unitOfWork.execute(async () => {
        const existing = await ports.store.findIdempotency(input.businessId, input.idempotencyKey);
        if (existing) {
          if (existing.command !== "amend" || existing.appointmentId !== input.appointmentId) {
            throw new ValidationError("idempotency key already used");
          }
          const appointment = await ports.store.lockAppointment(input.appointmentId);
          if (!appointment || appointment.businessId !== input.businessId || !appointment.currentRevisionId) {
            throw new DenialError();
          }
          const current = await ports.store.getRevision(appointment.currentRevisionId);
          await assertCanManage(input.actorIdentityId, appointment, current?.workerId);
          return { appointmentId: appointment.id, revisionId: appointment.currentRevisionId };
        }
        const appointment = await ports.store.lockAppointment(input.appointmentId);
        if (!appointment || appointment.businessId !== input.businessId) {
          throw new DenialError();
        }
        const current = appointment.currentRevisionId ? await ports.store.getRevision(appointment.currentRevisionId) : undefined;
        await assertCanManage(input.actorIdentityId, appointment, current?.workerId);
        await assertCanManage(input.actorIdentityId, appointment, input.workerId);
        if (appointment.status !== "confirmed" || !current || current.appointmentId !== appointment.id) {
          throw new ValidationError("appointment is not confirmed");
        }
        if (appointment.currentRevisionId !== input.expectedRevisionId) {
          throw new ValidationError("stale revision");
        }
        if (!(ports.clock.now() < current.scheduledStart)) {
          throw new ValidationError("appointment has started");
        }
        const previous = await ports.store.listRevisionServices(current.id);
        const sameServices =
          previous.length === input.serviceIds.length && previous.every((item, index) => item.serviceId === input.serviceIds[index]);
        if (current.workerId === input.workerId && current.scheduledStart.getTime() === input.start.getTime() && sameServices) {
          throw new ValidationError("no change");
        }
        if (!input.accepted) {
          throw new ValidationError("customer acceptance is required");
        }
        const preserved =
          current.workerId === input.workerId
            ? new Map(previous.map((item) => [item.serviceId, { price: item.agreedPrice, durationSeconds: item.agreedDurationSeconds }]))
            : undefined;
        const quoted = await quote({
          businessId: input.businessId,
          workerId: input.workerId,
          serviceIds: input.serviceIds,
          start: input.start,
          excludeAppointmentId: appointment.id,
          preserved,
          timing: current.scheduledStart.getTime() === input.start.getTime() ? "unchanged" : "scheduled",
        });
        const revisionId = randomUUID();
        await writeRevision({
          businessId: input.businessId,
          appointmentId: appointment.id,
          revisionId,
          revisionNumber: current.revisionNumber + 1,
          workerId: input.workerId,
          quoted,
        });
        await ports.store.insertIdempotency({
          businessId: input.businessId,
          key: input.idempotencyKey,
          command: "amend",
          appointmentId: appointment.id,
        });
        return { appointmentId: appointment.id, revisionId };
      });
    },
    async cancel(input) {
      return ports.unitOfWork.execute(async () => {
        const existing = await ports.store.findIdempotency(input.businessId, input.idempotencyKey);
        if (existing) {
          if (existing.command !== "cancel" || existing.appointmentId !== input.appointmentId) {
            throw new ValidationError("idempotency key already used");
          }
          const appointment = await ports.store.getAppointment(existing.appointmentId);
          if (!appointment || appointment.businessId !== input.businessId) {
            throw new DenialError();
          }
          const revision = appointment.currentRevisionId ? await ports.store.getRevision(appointment.currentRevisionId) : undefined;
          await assertCanManage(input.actorIdentityId, appointment, revision?.workerId);
          return { appointmentId: appointment.id };
        }
        const appointment = await ports.store.lockAppointment(input.appointmentId);
        if (!appointment || appointment.businessId !== input.businessId) {
          throw new DenialError();
        }
        const revision = appointment.currentRevisionId ? await ports.store.getRevision(appointment.currentRevisionId) : undefined;
        await assertCanManage(input.actorIdentityId, appointment, revision?.workerId);
        if (appointment.status === "cancelled") {
          return { appointmentId: appointment.id };
        }
        if (appointment.status !== "confirmed" || !revision) {
          throw new ValidationError("appointment is not confirmed");
        }
        if (!(ports.clock.now() < revision.scheduledStart)) {
          throw new ValidationError("appointment has started");
        }
        await ports.store.deleteOccupancy(appointment.id);
        await ports.store.updateAppointmentStatus(appointment.id, appointment.businessId, "cancelled");
        await ports.store.insertIdempotency({
          businessId: input.businessId,
          key: input.idempotencyKey,
          command: "cancel",
          appointmentId: appointment.id,
        });
        return { appointmentId: appointment.id };
      });
    },
  };
}
