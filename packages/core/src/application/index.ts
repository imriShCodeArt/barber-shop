import { randomUUID } from "node:crypto";
import { DenialError, ValidationError } from "../errors.js";
import type { Money } from "../money.js";
import { requireStaff } from "../modules/access/authorize.js";
import { listCandidateStarts } from "../modules/availability/candidates.js";
import { intervalFitsHours } from "../modules/availability/fit.js";
import { hoursForDate } from "../modules/availability/hours.js";
import type {
  AppointmentRecord,
  ConfirmedOccupancy,
  CorePorts,
  ScheduleExceptionRecord,
  ScheduleInterval,
  WorkingHourRecord,
} from "../ports/index.js";
import {
  addSeconds,
  formatLocalDate,
  localDateDiffDays,
  minutesSinceMidnight,
  parseLocalDate,
  parseTimeToMinutes,
  tryZonedLocalToUtc,
  zonedParts,
} from "../time.js";

import { accountUseCases } from "./accounts/index.js";
import { businessUseCases } from "./business/index.js";
import { catalogUseCases } from "./catalog/index.js";
import { effectiveTerms } from "./catalog/effective-terms.js";
import { assertText } from "./checks.js";
import type { ApplicationBoundary, Quote } from "./types.js";

export type { ApplicationBoundary, Quote } from "./types.js";

const RECOVERY_TTL_MS = 60 * 60 * 1000;

const LOCAL_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function assertWeekday(weekday: number): void {
  if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) {
    throw new ValidationError("invalid weekday");
  }
}

function assertScheduleIntervals(intervals: ScheduleInterval[]): void {
  const parsed = intervals.map((interval) => {
    if (!LOCAL_TIME.test(interval.startLocal) || !LOCAL_TIME.test(interval.endLocal)) {
      throw new ValidationError("invalid schedule interval");
    }
    const start = parseTimeToMinutes(interval.startLocal);
    const end = parseTimeToMinutes(interval.endLocal);
    if (!(start < end)) {
      throw new ValidationError("invalid schedule interval");
    }
    return { isBreak: interval.isBreak, start, end };
  });
  for (let i = 0; i < parsed.length; i += 1) {
    for (let j = i + 1; j < parsed.length; j += 1) {
      const left = parsed[i];
      const right = parsed[j];
      if (!left || !right || left.isBreak !== right.isBreak) {
        continue;
      }
      if (left.start < right.end && right.start < left.end) {
        throw new ValidationError("schedule intervals overlap");
      }
    }
  }
}

function assertLocalDate(localDate: string): { year: number; month: number; day: number } {
  try {
    return parseLocalDate(localDate);
  } catch {
    throw new ValidationError("invalid local date");
  }
}

function weekdayOfLocalDate(timeZone: string, localDate: string): number {
  const date = assertLocalDate(localDate);
  for (let hour = 0; hour < 24; hour += 1) {
    const instant = tryZonedLocalToUtc(timeZone, date.year, date.month, date.day, hour, 0);
    if (!instant) {
      continue;
    }
    const parts = zonedParts(instant, timeZone);
    if (parts.year === date.year && parts.month === date.month && parts.day === date.day) {
      return parts.weekday;
    }
  }
  throw new ValidationError("invalid local date");
}

function assertLocalEndpoints(timeZone: string, localDate: string, intervals: ScheduleInterval[]): void {
  const date = assertLocalDate(localDate);
  for (const interval of intervals) {
    const [startHour, startMinute] = interval.startLocal.split(":").map(Number);
    const [endHour, endMinute] = interval.endLocal.split(":").map(Number);
    if (
      startHour === undefined ||
      startMinute === undefined ||
      endHour === undefined ||
      endMinute === undefined ||
      !tryZonedLocalToUtc(timeZone, date.year, date.month, date.day, startHour, startMinute) ||
      !tryZonedLocalToUtc(timeZone, date.year, date.month, date.day, endHour, endMinute)
    ) {
      throw new ValidationError("nonexistent or ambiguous local time");
    }
  }
}

type FitContext = {
  timeZone: string;
  weeklyByWorker: Map<string, WorkingHourRecord[]>;
  exceptionsByWorker: Map<string, ScheduleExceptionRecord[]>;
  closures: { start: Date; end: Date }[];
  occupancy: ConfirmedOccupancy[];
};

function appointmentFits(appointment: ConfirmedOccupancy, context: FitContext): boolean {
  const weekly = context.weeklyByWorker.get(appointment.workerId) ?? [];
  const exceptions = context.exceptionsByWorker.get(appointment.workerId) ?? [];
  const parts = zonedParts(appointment.start, context.timeZone);
  const localDate = formatLocalDate(parts);
  const exception = exceptions.find((row) => row.localDate === localDate);
  const hours = hoursForDate(weekly, parts.weekday, exception ? exception.intervals : undefined);
  const occupied = context.occupancy
    .filter((row) => row.workerId === appointment.workerId && row.appointmentId !== appointment.appointmentId)
    .map((row) => ({ workerId: row.workerId, start: row.start, end: row.end }));
  return intervalFitsHours({
    start: appointment.start,
    end: appointment.end,
    timeZone: context.timeZone,
    hours,
    occupied,
    workerId: appointment.workerId,
    closures: context.closures,
  });
}

function assertSlotAndHorizon(input: {
  start: Date;
  now: Date;
  timeZone: string;
  slotIntervalMinutes: number;
  bookingHorizonDays: number;
  timing?: "scheduled" | "unchanged" | "immediate";
}): void {
  const timing = input.timing ?? "scheduled";
  if (timing === "immediate") {
    if (input.start.getTime() !== input.now.getTime()) {
      throw new ValidationError("walk-in starts at the current time");
    }
    return;
  }
  if (!(input.now < input.start)) {
    throw new ValidationError(timing === "unchanged" ? "appointment has started" : "start must be in the future");
  }
  if (timing === "unchanged") {
    return;
  }
  const startParts = zonedParts(input.start, input.timeZone);
  if (minutesSinceMidnight(startParts) % input.slotIntervalMinutes !== 0) {
    throw new ValidationError("start is not on the slot grid");
  }
  const today = zonedParts(input.now, input.timeZone);
  const days = localDateDiffDays(
    { year: today.year, month: today.month, day: today.day },
    { year: startParts.year, month: startParts.month, day: startParts.day },
  );
  if (days < 0 || days > input.bookingHorizonDays) {
    throw new ValidationError("start is outside the booking horizon");
  }
}

export function createApplicationBoundary(ports: CorePorts): ApplicationBoundary {

  async function requireWorker(businessId: string, workerId: string) {
    const worker = await ports.store.getWorker(workerId);
    if (!worker || worker.businessId !== businessId) {
      throw new ValidationError("worker unavailable");
    }
    return worker;
  }

  async function loadFitContext(businessId: string): Promise<FitContext> {
    const business = await ports.store.getBusiness(businessId);
    if (!business) {
      throw new ValidationError("business not found");
    }
    const occupancy = await ports.store.listConfirmedOccupancy(businessId);
    const workerIds = [...new Set(occupancy.map((row) => row.workerId))];
    const weeklyByWorker = new Map<string, WorkingHourRecord[]>();
    const exceptionsByWorker = new Map<string, ScheduleExceptionRecord[]>();
    for (const workerId of workerIds) {
      weeklyByWorker.set(workerId, await ports.store.listWorkingHours(workerId));
      exceptionsByWorker.set(workerId, await ports.store.listScheduleExceptions(workerId));
    }
    const closures = await ports.store.listClosures(businessId);
    return { timeZone: business.timeZone, weeklyByWorker, exceptionsByWorker, closures, occupancy };
  }

  async function rejectUnlessBookingsFit(businessId: string, workerId: string | undefined, mutate: (context: FitContext) => void): Promise<void> {
    const context = await loadFitContext(businessId);
    if (workerId && !context.weeklyByWorker.has(workerId)) {
      context.weeklyByWorker.set(workerId, await ports.store.listWorkingHours(workerId));
      context.exceptionsByWorker.set(workerId, await ports.store.listScheduleExceptions(workerId));
    }
    mutate(context);
    const relevant = workerId ? context.occupancy.filter((row) => row.workerId === workerId) : context.occupancy;
    if (!relevant.every((appointment) => appointmentFits(appointment, context))) {
      throw new ValidationError("resolve future bookings first");
    }
  }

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
    async setWeeklyHours(input) {
      assertWeekday(input.weekday);
      assertScheduleIntervals([{ startLocal: input.startLocal, endLocal: input.endLocal, isBreak: false }]);
      await ports.unitOfWork.execute(async () => {
        requireStaff(await ports.store.findStaffAccess(input.businessId, input.actorIdentityId), "configure");
        await requireWorker(input.businessId, input.workerId);
        await rejectUnlessBookingsFit(input.businessId, input.workerId, (context) => {
          const current = context.weeklyByWorker.get(input.workerId) ?? [];
          context.weeklyByWorker.set(input.workerId, [
            ...current.filter((row) => row.weekday !== input.weekday),
            { weekday: input.weekday, startLocal: input.startLocal, endLocal: input.endLocal, isBreak: false },
          ]);
        });
        await ports.store.replaceWeekdayIntervals({
          businessId: input.businessId,
          workerId: input.workerId,
          weekday: input.weekday,
          intervals: [{ id: randomUUID(), startLocal: input.startLocal, endLocal: input.endLocal, isBreak: false }],
        });
      });
    },
    async setWeeklySchedule(input) {
      assertWeekday(input.weekday);
      assertScheduleIntervals(input.intervals);
      await ports.unitOfWork.execute(async () => {
        requireStaff(await ports.store.findStaffAccess(input.businessId, input.actorIdentityId), "configure");
        await requireWorker(input.businessId, input.workerId);
        await rejectUnlessBookingsFit(input.businessId, input.workerId, (context) => {
          const current = context.weeklyByWorker.get(input.workerId) ?? [];
          context.weeklyByWorker.set(input.workerId, [
            ...current.filter((row) => row.weekday !== input.weekday),
            ...input.intervals.map((interval) => ({ weekday: input.weekday, ...interval })),
          ]);
        });
        await ports.store.replaceWeekdayIntervals({
          businessId: input.businessId,
          workerId: input.workerId,
          weekday: input.weekday,
          intervals: input.intervals.map((interval) => ({ id: randomUUID(), ...interval })),
        });
      });
    },
    async setScheduleException(input) {
      assertScheduleIntervals(input.intervals);
      assertLocalDate(input.localDate);
      await ports.unitOfWork.execute(async () => {
        requireStaff(await ports.store.findStaffAccess(input.businessId, input.actorIdentityId), "configure");
        await requireWorker(input.businessId, input.workerId);
        const business = await ports.store.getBusiness(input.businessId);
        if (!business) {
          throw new ValidationError("business not found");
        }
        if (input.intervals.length > 0) {
          assertLocalEndpoints(business.timeZone, input.localDate, input.intervals);
        }
        if (!input.isDisruption) {
          await rejectUnlessBookingsFit(input.businessId, input.workerId, (context) => {
            const current = context.exceptionsByWorker.get(input.workerId) ?? [];
            context.exceptionsByWorker.set(input.workerId, [
              ...current.filter((row) => row.localDate !== input.localDate),
              { localDate: input.localDate, isDisruption: false, intervals: input.intervals },
            ]);
          });
        }
        await ports.store.upsertScheduleException({
          id: randomUUID(),
          businessId: input.businessId,
          workerId: input.workerId,
          localDate: input.localDate,
          isDisruption: input.isDisruption,
          intervals: input.intervals.map((interval) => ({ id: randomUUID(), ...interval })),
        });
      });
    },
    async clearScheduleException(input) {
      assertLocalDate(input.localDate);
      await ports.unitOfWork.execute(async () => {
        requireStaff(await ports.store.findStaffAccess(input.businessId, input.actorIdentityId), "configure");
        await requireWorker(input.businessId, input.workerId);
        await rejectUnlessBookingsFit(input.businessId, input.workerId, (context) => {
          const current = context.exceptionsByWorker.get(input.workerId) ?? [];
          context.exceptionsByWorker.set(
            input.workerId,
            current.filter((row) => row.localDate !== input.localDate),
          );
        });
        await ports.store.clearScheduleException(input.workerId, input.localDate);
      });
    },
    async addBusinessClosure(input) {
      if (!(input.start < input.end)) {
        throw new ValidationError("invalid closure");
      }
      return ports.unitOfWork.execute(async () => {
        requireStaff(await ports.store.findStaffAccess(input.businessId, input.actorIdentityId), "configure");
        if (!input.isDisruption) {
          await rejectUnlessBookingsFit(input.businessId, undefined, (context) => {
            context.closures = [...context.closures, { start: input.start, end: input.end }];
          });
        }
        const closureId = randomUUID();
        await ports.store.insertClosure({
          id: closureId,
          businessId: input.businessId,
          start: input.start,
          end: input.end,
          isDisruption: input.isDisruption,
        });
        return { closureId };
      });
    },
    async listAffectedAppointments(input) {
      const access = await ports.store.findStaffAccess(input.businessId, input.actorIdentityId);
      if (!access || access.revokedAt) {
        throw new DenialError();
      }
      const context = await loadFitContext(input.businessId);
      const affected = context.occupancy.filter((row) => !appointmentFits(row, context));
      const visible =
        access.appointmentScope === "own_worker" ? affected.filter((row) => row.workerId === access.workerId) : affected;
      return visible.map((row) => ({
        appointmentId: row.appointmentId,
        workerId: row.workerId,
        start: row.start,
        end: row.end,
      }));
    },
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
