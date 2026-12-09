import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { DenialError, ValidationError } from "../errors.js";
import { occupancyOverlaps } from "../modules/booking/overlap.js";
import type {
  AppointmentAccessRecord,
  AppointmentRecord,
  AppointmentSnapshot,
  BusinessClosureRecord,
  ConfirmedOccupancy,
  CorePorts,
  CustomerRecord,
  FutureConfirmedItem,
  IdempotencyRecord,
  IdentityPort,
  OperationalStore,
  RevisionRecord,
  RevisionServiceRecord,
  ScheduleExceptionRecord,
  WorkingHourRecord,
} from "../ports/index.js";
import { createApplicationBoundary } from "./index.js";

export function createMemoryIdentity(): IdentityPort {
  const users = new Map<string, { id: string; login: string; password: string }>();
  const sessions = new Map<string, { userId: string; revoked: boolean }>();
  const recoveries: { login: string; secret: string; expiresAt: Date; consumed: boolean }[] = [];

  return {
    async register(input) {
      if ([...users.values()].some((user) => user.login === input.login)) {
        throw new ValidationError("login unavailable");
      }
      const id = randomUUID();
      users.set(id, { id, login: input.login, password: input.password });
      return id;
    },
    async authenticate(input) {
      return [...users.values()].find((user) => user.login === input.login && user.password === input.password)?.id;
    },
    async exists(userIdentityId) {
      return users.has(userIdentityId);
    },
    async openSession(userIdentityId) {
      const sessionId = randomUUID();
      sessions.set(sessionId, { userId: userIdentityId, revoked: false });
      return sessionId;
    },
    async signOut(sessionId) {
      const session = sessions.get(sessionId);
      if (session) {
        session.revoked = true;
      }
    },
    async resolveSession(sessionId) {
      const session = sessions.get(sessionId);
      if (!session || session.revoked) {
        return undefined;
      }
      return session.userId;
    },
    async beginAccountRecovery(input) {
      const user = [...users.values()].find((row) => row.login === input.login);
      if (!user) {
        return undefined;
      }
      for (const grant of recoveries) {
        if (grant.login === input.login && !grant.consumed) {
          grant.consumed = true;
        }
      }
      const secret = `recover-${recoveries.length}`;
      recoveries.push({ login: input.login, secret, expiresAt: input.expiresAt, consumed: false });
      return secret;
    },
    async completeAccountRecovery(input) {
      const grant = recoveries.find(
        (row) => row.login === input.login && row.secret === input.secret && !row.consumed && input.now < row.expiresAt,
      );
      const user = [...users.values()].find((row) => row.login === input.login);
      if (!grant || !user) {
        return false;
      }
      user.password = input.newPassword;
      grant.consumed = true;
      for (const session of sessions.values()) {
        if (session.userId === user.id) {
          session.revoked = true;
        }
      }
      return true;
    },
  };
}

export function createMemoryStore(): OperationalStore {
  const businesses = new Map<string, Awaited<ReturnType<OperationalStore["getBusiness"]>>>();
  const staff = new Map<string, NonNullable<Awaited<ReturnType<OperationalStore["findStaffAccess"]>>>>();
  const workers = new Map<string, NonNullable<Awaited<ReturnType<OperationalStore["getWorker"]>>>>();
  const categories = new Map<string, NonNullable<Awaited<ReturnType<OperationalStore["getCategory"]>>>>();
  const services = new Map<string, NonNullable<Awaited<ReturnType<OperationalStore["getService"]>>>>();
  const workerServices = new Map<string, NonNullable<Awaited<ReturnType<OperationalStore["getWorkerService"]>>>>();
  const hours = new Map<string, WorkingHourRecord[]>();
  const exceptions = new Map<string, ScheduleExceptionRecord[]>();
  const closures: BusinessClosureRecord[] = [];
  const occupancy: ConfirmedOccupancy[] = [];
  const idempotency = new Map<string, IdempotencyRecord>();
  const customers = new Map<string, CustomerRecord>();
  const appointments = new Map<string, AppointmentRecord & { revisionId?: string }>();
  const revisions = new Map<string, RevisionRecord>();
  const agreed: (RevisionServiceRecord & { revisionId: string })[] = [];
  const grants: AppointmentAccessRecord[] = [];

  function snapshots(filter: {
    businessId?: string;
    appointmentId?: string;
    workerId?: string;
    customerId?: string;
  }): AppointmentSnapshot[] {
    const rows: AppointmentSnapshot[] = [];
    for (const appointment of appointments.values()) {
      if (filter.businessId && appointment.businessId !== filter.businessId) {
        continue;
      }
      if (filter.appointmentId && appointment.id !== filter.appointmentId) {
        continue;
      }
      if (filter.customerId && appointment.customerId !== filter.customerId) {
        continue;
      }
      if (!appointment.currentRevisionId) {
        continue;
      }
      const revision = revisions.get(appointment.currentRevisionId);
      if (!revision || (filter.workerId && revision.workerId !== filter.workerId)) {
        continue;
      }
      const services = agreed
        .filter((row) => row.revisionId === revision.id)
        .sort((a, b) => a.position - b.position)
        .map((row) => ({
          serviceId: row.serviceId,
          position: row.position,
          agreedPrice: row.agreedPrice,
          agreedDurationSeconds: row.agreedDurationSeconds,
        }));
      const slot = occupancy.find((row) => row.appointmentId === appointment.id);
      const duration = services.reduce((sum, item) => sum + item.agreedDurationSeconds, 0);
      const { revisionId: _revisionId, ...record } = appointment;
      rows.push({
        appointment: record,
        revision,
        services,
        workerId: revision.workerId,
        start: slot?.start ?? revision.scheduledStart,
        end: slot?.end ?? new Date(revision.scheduledStart.getTime() + duration * 1000),
      });
    }
    return rows;
  }

  return {
    async insertBusiness(row) {
      businesses.set(row.id, row);
    },
    async updateBusiness(row) {
      businesses.set(row.id, row);
    },
    async getBusiness(id) {
      return businesses.get(id);
    },
    async countAppointments(businessId) {
      return [...appointments.values()].filter((row) => row.businessId === businessId).length;
    },
    async insertStaffAccess(row) {
      staff.set(`${row.businessId}:${row.userIdentityId}`, row);
    },
    async updateStaffAccess(row) {
      staff.set(`${row.businessId}:${row.userIdentityId}`, row);
    },
    async findStaffAccess(businessId, userIdentityId) {
      return staff.get(`${businessId}:${userIdentityId}`);
    },
    async lockActiveOwners(businessId) {
      return [...staff.values()].filter((row) => row.businessId === businessId && row.role === "owner" && !row.revokedAt);
    },
    async insertWorker(row) {
      workers.set(row.id, row);
    },
    async updateWorker(row) {
      workers.set(row.id, row);
    },
    async getWorker(id) {
      return workers.get(id);
    },
    async insertCategory(row) {
      categories.set(row.id, row);
    },
    async getCategory(id) {
      return categories.get(id);
    },
    async insertService(row) {
      services.set(row.id, row);
    },
    async updateService(row) {
      services.set(row.id, row);
    },
    async getService(id) {
      return services.get(id);
    },
    async insertWorkerService(row) {
      workerServices.set(`${row.workerId}:${row.serviceId}`, row);
    },
    async updateWorkerService(row) {
      const current = workerServices.get(`${row.workerId}:${row.serviceId}`);
      workerServices.set(`${row.workerId}:${row.serviceId}`, { ...current, ...row });
    },
    async deleteWorkerService(workerId, serviceId) {
      workerServices.delete(`${workerId}:${serviceId}`);
    },
    async getWorkerService(workerId, serviceId) {
      return workerServices.get(`${workerId}:${serviceId}`);
    },
    async listFutureConfirmedItems(businessId, now) {
      const items: FutureConfirmedItem[] = [];
      for (const appointment of appointments.values()) {
        if (appointment.businessId !== businessId || appointment.status !== "confirmed" || !appointment.revisionId) {
          continue;
        }
        const revision = revisions.get(appointment.revisionId);
        if (!revision || !(now < revision.scheduledStart)) {
          continue;
        }
        for (const item of agreed.filter((row) => row.revisionId === revision.id)) {
          items.push({
            appointmentId: appointment.id,
            workerId: revision.workerId,
            serviceId: item.serviceId,
            agreedPrice: item.agreedPrice,
            agreedDurationSeconds: item.agreedDurationSeconds,
          });
        }
      }
      return items;
    },
    async replaceWeeklyHours(input) {
      await this.replaceWeekdayIntervals({
        businessId: input.businessId,
        workerId: input.workerId,
        weekday: input.weekday,
        intervals: [{ id: input.id, startLocal: input.startLocal, endLocal: input.endLocal, isBreak: false }],
      });
    },
    async replaceWeekdayIntervals(input) {
      const current = hours.get(input.workerId) ?? [];
      hours.set(input.workerId, [
        ...current.filter((row) => row.weekday !== input.weekday),
        ...input.intervals.map((interval) => ({
          weekday: input.weekday,
          startLocal: interval.startLocal,
          endLocal: interval.endLocal,
          isBreak: interval.isBreak,
        })),
      ]);
    },
    async listWorkingHours(workerId) {
      return hours.get(workerId) ?? [];
    },
    async getScheduleException(workerId, localDate) {
      return (exceptions.get(workerId) ?? []).find((row) => row.localDate === localDate);
    },
    async listScheduleExceptions(workerId) {
      return exceptions.get(workerId) ?? [];
    },
    async upsertScheduleException(input) {
      const current = exceptions.get(input.workerId) ?? [];
      exceptions.set(input.workerId, [
        ...current.filter((row) => row.localDate !== input.localDate),
        {
          localDate: input.localDate,
          isDisruption: input.isDisruption,
          intervals: input.intervals.map((interval) => ({
            startLocal: interval.startLocal,
            endLocal: interval.endLocal,
            isBreak: interval.isBreak,
          })),
        },
      ]);
    },
    async clearScheduleException(workerId, localDate) {
      exceptions.set(
        workerId,
        (exceptions.get(workerId) ?? []).filter((row) => row.localDate !== localDate),
      );
    },
    async insertClosure(row) {
      closures.push(row);
    },
    async listClosures(businessId) {
      return closures.filter((row) => row.businessId === businessId);
    },
    async listConfirmedOccupancy(businessId) {
      return occupancy.filter((row) => {
        const appointment = appointments.get(row.appointmentId);
        return row.businessId === businessId && appointment?.status === "confirmed";
      });
    },
    async listReservedOccupancy(businessId) {
      return occupancy.filter((row) => row.businessId === businessId);
    },
    async listOccupancy(workerId) {
      return occupancy
        .filter((row) => row.workerId === workerId)
        .map((row) => ({ workerId: row.workerId, start: row.start, end: row.end }));
    },
    async insertCustomer(row) {
      customers.set(row.id, row);
    },
    async getCustomer(id) {
      return customers.get(id);
    },
    async updateCustomer(row) {
      const current = customers.get(row.id);
      if (current?.businessId === row.businessId) {
        customers.set(row.id, row);
      }
    },
    async searchCustomers(businessId, query) {
      const needle = query.trim().toLowerCase();
      return [...customers.values()]
        .filter(
          (row) =>
            row.businessId === businessId &&
            (row.name.toLowerCase().includes(needle) || row.contact.toLowerCase().includes(needle)),
        )
        .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
    },
    async listLinkedCustomers(businessId, userIdentityId) {
      return [...customers.values()].filter((row) => row.businessId === businessId && row.userIdentityId === userIdentityId);
    },
    async insertAppointment(row) {
      appointments.set(row.id, { ...row, currentRevisionId: undefined });
    },
    async getAppointment(id) {
      return appointments.get(id);
    },
    async lockAppointment(id) {
      return appointments.get(id);
    },
    async updateAppointmentStatus(appointmentId, businessId, status, unservedReason) {
      const appointment = appointments.get(appointmentId);
      if (appointment && appointment.businessId === businessId) {
        appointment.status = status;
        appointment.unservedReason = status === "unserved" ? unservedReason : undefined;
      }
    },
    async listAppointmentSnapshots(input) {
      return snapshots(input);
    },
    async getAppointmentSnapshot(appointmentId) {
      return snapshots({ appointmentId })[0];
    },
    async insertAppointmentAccess(row) {
      grants.push({ ...row });
    },
    async findAppointmentAccessByHash(secretHash) {
      return [...grants].reverse().find((row) => row.secretHash === secretHash);
    },
    async listAppointmentAccess(appointmentId) {
      return grants.filter((row) => row.appointmentId === appointmentId);
    },
    async revokeActiveAppointmentAccess(appointmentId, revokedAt) {
      for (const grant of grants) {
        if (grant.appointmentId === appointmentId && !grant.revokedAt) {
          grant.revokedAt = revokedAt;
        }
      }
    },
    async getRevision(id) {
      return revisions.get(id);
    },
    async listRevisionServices(revisionId) {
      return agreed
        .filter((row) => row.revisionId === revisionId)
        .sort((a, b) => a.position - b.position)
        .map((row) => ({
          serviceId: row.serviceId,
          position: row.position,
          agreedPrice: row.agreedPrice,
          agreedDurationSeconds: row.agreedDurationSeconds,
        }));
    },
    async insertRevision(row) {
      revisions.set(row.id, row);
    },
    async insertAppointmentService(row) {
      agreed.push({
        revisionId: row.revisionId,
        serviceId: row.serviceId,
        position: row.position,
        agreedPrice: row.agreedPrice,
        agreedDurationSeconds: row.agreedDurationSeconds,
      });
    },
    async setCurrentRevision(appointmentId, _businessId, revisionId) {
      const appointment = appointments.get(appointmentId);
      if (appointment) {
        appointment.currentRevisionId = revisionId;
        appointment.revisionId = revisionId;
      }
    },
    async insertOccupancy(row) {
      const interval: ConfirmedOccupancy = {
        appointmentId: row.appointmentId,
        businessId: row.businessId,
        workerId: row.workerId,
        start: row.start,
        end: row.end,
      };
      if (occupancy.some((existing) => existing.appointmentId !== row.appointmentId && occupancyOverlaps(existing, interval))) {
        throw new ValidationError("time is not available");
      }
      const remaining = occupancy.filter((existing) => existing.appointmentId !== row.appointmentId);
      occupancy.splice(0, occupancy.length, ...remaining, interval);
    },
    async deleteOccupancy(appointmentId) {
      const remaining = occupancy.filter((existing) => existing.appointmentId !== appointmentId);
      occupancy.splice(0, occupancy.length, ...remaining);
    },
    async findIdempotency(businessId, key) {
      return idempotency.get(`${businessId}:${key}`);
    },
    async insertIdempotency(row) {
      idempotency.set(`${row.businessId}:${row.key}`, { command: row.command, appointmentId: row.appointmentId });
    },
  };
}

export function createTestApp(now = "2026-12-08T12:00:00.000Z"): ReturnType<typeof createApplicationBoundary> {
  const ports = {
    clock: { now: () => new Date(now) },
    identity: createMemoryIdentity(),
    entitlement: { verify: async () => ({ verified: false }) },
    guestDelivery: { deliver: async () => undefined },
    unitOfWork: { execute: async (work) => work() },
    store: createMemoryStore(),
  } satisfies CorePorts;
  return createApplicationBoundary(ports);
}

export async function configureShop(app: ReturnType<typeof createApplicationBoundary>) {
  const { userIdentityId: actorIdentityId } = await app.registerAccount({
    login: "owner@example.test",
    password: "example-owner-pass",
  });
  const { businessId } = await app.initializeBusiness({
    actorIdentityId,
    name: "Example Cuts",
    timeZone: "America/New_York",
    currency: "USD",
    slotIntervalMinutes: 15,
    bookingHorizonDays: 60,
  });
  const { workerId } = await app.addWorker({ actorIdentityId, businessId, displayName: "Alex" });
  const { serviceId } = await app.addService({
    actorIdentityId,
    businessId,
    name: "Cut",
    price: "25",
    durationSeconds: 1800,
  });
  await app.assignWorkerService({ actorIdentityId, businessId, workerId, serviceId });
  await app.setWeeklyHours({
    actorIdentityId,
    businessId,
    workerId,
    weekday: 1,
    startLocal: "09:00",
    endLocal: "17:00",
  });
  return { actorIdentityId, businessId, workerId, serviceId };
}

export async function bookedServices(app: ReturnType<typeof createApplicationBoundary>, appointmentId: string) {
  const appointment = await app.ports.store.getAppointment(appointmentId);
  assert.ok(appointment?.currentRevisionId);
  const revision = await app.ports.store.getRevision(appointment.currentRevisionId);
  assert.ok(revision);
  const services = await app.ports.store.listRevisionServices(appointment.currentRevisionId);
  return { appointment, revision, services };
}

export function createScenarioApp(now = "2026-12-08T12:00:00.000Z") {
  let current = new Date(now);
  const delivered: { appointmentId: string; secret: string }[] = [];
  const ports = {
    clock: { now: () => new Date(current.getTime()) },
    identity: createMemoryIdentity(),
    entitlement: { verify: async (input: { proofAccepted: boolean }) => ({ verified: input.proofAccepted === true }) },
    guestDelivery: {
      deliver: async (input: { appointmentId: string; secret: string }) => {
        delivered.push({ appointmentId: input.appointmentId, secret: input.secret });
      },
    },
    unitOfWork: { execute: async <T>(work: () => Promise<T>) => work() },
    store: createMemoryStore(),
  } satisfies CorePorts;
  return {
    app: createApplicationBoundary(ports),
    delivered,
    at(iso: string) {
      current = new Date(iso);
    },
  };
}

export function denied(error: unknown): boolean {
  return error instanceof DenialError && error.message === "not authorized";
}

export async function reserved(app: ReturnType<typeof createApplicationBoundary>, businessId: string) {
  return (await app.ports.store.listReservedOccupancy(businessId))
    .map((row) => ({
      appointmentId: row.appointmentId,
      start: row.start.toISOString(),
      end: row.end.toISOString(),
    }))
    .sort((left, right) => left.appointmentId.localeCompare(right.appointmentId));
}
