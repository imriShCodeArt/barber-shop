import { randomUUID } from "node:crypto";
import { DenialError, ValidationError } from "../errors.js";
import { generateGuestSecret, hashGuestSecret } from "../guest-secret.js";
import { addMoney, type Money } from "../money.js";
import { requireStaff } from "../modules/access/authorize.js";
import { intervalFitsHours } from "../modules/availability/fit.js";
import { hoursForDate } from "../modules/availability/hours.js";
import type {
  AppointmentRecord,
  AppointmentSnapshot,
  AppointmentStatus,
  CorePorts,
} from "../ports/index.js";
import { addSeconds, formatLocalDate, zonedParts } from "../time.js";
import { effectiveTerms } from "./catalog/effective-terms.js";
import { assertSlotAndHorizon, assertText } from "./checks.js";
import { requireWorker as requireBusinessWorker } from "./require-worker.js";
import type { AppointmentAction, AppointmentDetails, Quote, Viewer } from "./types.js";

function actionsFor(viewer: Viewer, status: AppointmentStatus, start: Date, now: Date): AppointmentAction[] {
  if (status !== "confirmed") {
    return [];
  }
  if (now < start) {
    return ["amend", "cancel"];
  }
  return viewer === "staff" ? ["record_outcome"] : [];
}

const GUEST_ACCESS_TTL_MS = 90 * 24 * 60 * 60 * 1000;

export function createShared(ports: CorePorts) {
  function requireWorker(businessId: string, workerId: string) {
    return requireBusinessWorker(ports.store, businessId, workerId);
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
    const occupied = (await ports.store.listReservedOccupancy(input.businessId))
      .filter((row) => row.workerId === input.workerId && row.appointmentId !== input.excludeAppointmentId)
      .map((row) => ({ workerId: row.workerId, start: row.start, end: row.end }));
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

  async function issueGuestGrant(businessId: string, appointmentId: string, suppliedSecret?: string): Promise<string> {
    const locked = await ports.store.lockAppointment(appointmentId);
    if (!locked || locked.businessId !== businessId) {
      throw new DenialError();
    }
    const now = ports.clock.now();
    const secret = suppliedSecret ?? generateGuestSecret();
    await ports.store.revokeActiveAppointmentAccess(appointmentId, now);
    await ports.store.insertAppointmentAccess({
      id: randomUUID(),
      businessId,
      appointmentId,
      secretHash: hashGuestSecret(secret),
      expiresAt: new Date(now.getTime() + GUEST_ACCESS_TTL_MS),
      revokedAt: undefined,
      createdAt: now,
    });
    await ports.guestDelivery.deliver({ appointmentId, secret });
    return secret;
  }

  async function activeGuestGrant(secret: string) {
    if (secret.trim().length === 0) {
      return undefined;
    }
    const grant = await ports.store.findAppointmentAccessByHash(hashGuestSecret(secret));
    if (!grant || grant.revokedAt || !(ports.clock.now() < grant.expiresAt)) {
      return undefined;
    }
    return grant;
  }

  async function authorizeAppointmentActor(input: {
    actorIdentityId: string;
    guestSecret?: string;
    appointment: AppointmentRecord;
    workerId: string | undefined;
  }): Promise<Viewer> {
    if (input.guestSecret !== undefined) {
      const grant = await activeGuestGrant(input.guestSecret);
      if (!grant || grant.appointmentId !== input.appointment.id || grant.businessId !== input.appointment.businessId) {
        throw new DenialError();
      }
      return "guest";
    }
    const access = await ports.store.findStaffAccess(input.appointment.businessId, input.actorIdentityId);
    if (access && !access.revokedAt) {
      requireStaff(access, "book", input.workerId);
      return "staff";
    }
    const customer = await ports.store.getCustomer(input.appointment.customerId);
    if (customer?.businessId === input.appointment.businessId && customer.userIdentityId === input.actorIdentityId) {
      return "customer";
    }
    throw new DenialError();
  }

  async function describeAppointment(snapshot: AppointmentSnapshot, viewer: Viewer): Promise<AppointmentDetails> {
    const customer = await ports.store.getCustomer(snapshot.appointment.customerId);
    const worker = await ports.store.getWorker(snapshot.workerId);
    const items: AppointmentDetails["items"] = [];
    let total: Money = "0";
    for (const item of snapshot.services) {
      const service = await ports.store.getService(item.serviceId);
      items.push({
        serviceId: item.serviceId,
        serviceName: service?.name ?? item.serviceId,
        price: item.agreedPrice,
        durationSeconds: item.agreedDurationSeconds,
      });
      total = addMoney(total, item.agreedPrice);
    }
    return {
      appointmentId: snapshot.appointment.id,
      revisionId: snapshot.revision.id,
      businessId: snapshot.appointment.businessId,
      customerId: snapshot.appointment.customerId,
      customerName: customer?.businessId === snapshot.appointment.businessId ? customer.name : "",
      customerContact: customer?.businessId === snapshot.appointment.businessId ? customer.contact : "",
      workerId: snapshot.workerId,
      workerName: worker?.businessId === snapshot.appointment.businessId ? worker.displayName : "",
      channel: snapshot.appointment.channel,
      status: snapshot.appointment.status,
      unservedReason: snapshot.appointment.unservedReason,
      start: snapshot.start,
      end: snapshot.end,
      currency: snapshot.revision.currency,
      items,
      total,
      actions: actionsFor(viewer, snapshot.appointment.status, snapshot.start, ports.clock.now()),
    };
  }

  async function requireAppointment(businessId: string, appointmentId: string, lock: boolean): Promise<AppointmentRecord> {
    const appointment = lock ? await ports.store.lockAppointment(appointmentId) : await ports.store.getAppointment(appointmentId);
    if (!appointment || appointment.businessId !== businessId) {
      throw new DenialError();
    }
    return appointment;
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
    return createGuestCustomer(input);
  }

  async function createGuestCustomer(input: {
    businessId: string;
    customerName: string | undefined;
    customerContact: string | undefined;
  }): Promise<string> {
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
    requireWorker,
    hoursAndClosures,
    quote,
    bookingActor,
    issueGuestGrant,
    activeGuestGrant,
    authorizeAppointmentActor,
    describeAppointment,
    requireAppointment,
    resolveCustomer,
    createGuestCustomer,
    writeRevision,
  };
}

export type BoundaryShared = ReturnType<typeof createShared>;
