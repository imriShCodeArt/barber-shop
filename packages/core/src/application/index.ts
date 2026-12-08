import { randomUUID } from "node:crypto";
import { ValidationError } from "../errors.js";
import { addMoney, type Money } from "../money.js";
import { requireStaff } from "../modules/access/authorize.js";
import { listCandidateStarts } from "../modules/availability/candidates.js";
import { intervalFitsHours } from "../modules/availability/fit.js";
import type { CorePorts } from "../ports/index.js";
import { addSeconds, localDateDiffDays, minutesSinceMidnight, zonedParts } from "../time.js";

export type Quote = {
  businessId: string;
  workerId: string;
  start: Date;
  end: Date;
  currency: string;
  items: { serviceId: string; price: Money; durationSeconds: number }[];
};

export type ApplicationBoundary = {
  ports: CorePorts;
  initializeBusiness(input: {
    actorIdentityId: string;
    name: string;
    timeZone: string;
    currency: string;
    slotIntervalMinutes: number;
    bookingHorizonDays: number;
  }): Promise<{ businessId: string }>;
  addWorker(input: { actorIdentityId: string; businessId: string; displayName: string }): Promise<{ workerId: string }>;
  addService(input: {
    actorIdentityId: string;
    businessId: string;
    name: string;
    price: Money;
    durationSeconds: number;
  }): Promise<{ serviceId: string }>;
  assignWorkerService(input: {
    actorIdentityId: string;
    businessId: string;
    workerId: string;
    serviceId: string;
  }): Promise<void>;
  setWeeklyHours(input: {
    actorIdentityId: string;
    businessId: string;
    workerId: string;
    weekday: number;
    startLocal: string;
    endLocal: string;
  }): Promise<void>;
  listAvailability(input: {
    businessId: string;
    workerId: string;
    serviceIds: string[];
    localDate: string;
  }): Promise<{ starts: Date[] }>;
  quote(input: { businessId: string; workerId: string; serviceIds: string[]; start: Date }): Promise<Quote>;
  book(input: {
    actorIdentityId: string;
    businessId: string;
    workerId: string;
    serviceIds: string[];
    start: Date;
    customerName: string;
    customerContact: string;
    idempotencyKey: string;
    channel?: "online" | "phone" | "walk_in" | "other";
  }): Promise<{ appointmentId: string }>;
};

async function effectiveTerms(
  ports: CorePorts,
  businessId: string,
  workerId: string,
  serviceIds: string[],
): Promise<{ items: Quote["items"]; durationSeconds: number; total: Money }> {
  if (serviceIds.length === 0) {
    throw new ValidationError("select at least one service");
  }
  const unique = new Set(serviceIds);
  if (unique.size !== serviceIds.length) {
    throw new ValidationError("duplicate service");
  }
  const worker = await ports.store.getWorker(workerId);
  if (!worker?.active || worker.businessId !== businessId) {
    throw new ValidationError("worker unavailable");
  }
  const items: Quote["items"] = [];
  let durationSeconds = 0;
  let total: Money = "0";
  for (const serviceId of serviceIds) {
    const service = await ports.store.getService(serviceId);
    if (!service?.active || service.businessId !== worker.businessId) {
      throw new ValidationError("service unavailable");
    }
    const eligibility = await ports.store.getWorkerService(workerId, serviceId);
    if (!eligibility) {
      throw new ValidationError("worker is not eligible");
    }
    const price = eligibility.priceOverride ?? service.defaultPrice;
    const duration = eligibility.durationOverrideSeconds ?? service.defaultDurationSeconds;
    items.push({ serviceId, price, durationSeconds: duration });
    durationSeconds += duration;
    total = addMoney(total, price);
  }
  return { items, durationSeconds, total };
}

function assertSlotAndHorizon(input: {
  start: Date;
  now: Date;
  timeZone: string;
  slotIntervalMinutes: number;
  bookingHorizonDays: number;
}): void {
  if (!(input.now < input.start)) {
    throw new ValidationError("start must be in the future");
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
  async function quote(input: {
    businessId: string;
    workerId: string;
    serviceIds: string[];
    start: Date;
  }): Promise<Quote> {
    const business = await ports.store.getBusiness(input.businessId);
    if (!business) {
      throw new ValidationError("business not found");
    }
    const terms = await effectiveTerms(ports, input.businessId, input.workerId, input.serviceIds);
    const end = addSeconds(input.start, terms.durationSeconds);
    assertSlotAndHorizon({
      start: input.start,
      now: ports.clock.now(),
      timeZone: business.timeZone,
      slotIntervalMinutes: business.slotIntervalMinutes,
      bookingHorizonDays: business.bookingHorizonDays,
    });
    const hours = await ports.store.listWorkingHours(input.workerId);
    const occupied = await ports.store.listOccupancy(input.workerId);
    if (
      !intervalFitsHours({
        start: input.start,
        end,
        timeZone: business.timeZone,
        hours,
        occupied,
        workerId: input.workerId,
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

  return {
    ports,
    async initializeBusiness(input) {
      return ports.unitOfWork.execute(async () => {
        const businessId = randomUUID();
        await ports.store.insertBusiness({
          id: businessId,
          name: input.name,
          timeZone: input.timeZone,
          currency: input.currency,
          slotIntervalMinutes: input.slotIntervalMinutes,
          bookingHorizonDays: input.bookingHorizonDays,
        });
        await ports.store.insertStaffAccess({
          id: randomUUID(),
          businessId,
          userIdentityId: input.actorIdentityId,
          role: "owner",
          appointmentScope: "business",
          workerId: undefined,
          revokedAt: undefined,
        });
        return { businessId };
      });
    },
    async addWorker(input) {
      return ports.unitOfWork.execute(async () => {
        requireStaff(await ports.store.findStaffAccess(input.businessId, input.actorIdentityId), "configure");
        const workerId = randomUUID();
        await ports.store.insertWorker({
          id: workerId,
          businessId: input.businessId,
          displayName: input.displayName,
          active: true,
        });
        return { workerId };
      });
    },
    async addService(input) {
      return ports.unitOfWork.execute(async () => {
        requireStaff(await ports.store.findStaffAccess(input.businessId, input.actorIdentityId), "configure");
        const serviceId = randomUUID();
        await ports.store.insertService({
          id: serviceId,
          businessId: input.businessId,
          name: input.name,
          defaultPrice: input.price,
          defaultDurationSeconds: input.durationSeconds,
          active: true,
        });
        return { serviceId };
      });
    },
    async assignWorkerService(input) {
      await ports.unitOfWork.execute(async () => {
        requireStaff(await ports.store.findStaffAccess(input.businessId, input.actorIdentityId), "configure");
        const worker = await ports.store.getWorker(input.workerId);
        const service = await ports.store.getService(input.serviceId);
        if (!worker || !service || worker.businessId !== input.businessId || service.businessId !== input.businessId) {
          throw new ValidationError("worker or service unavailable");
        }
        await ports.store.insertWorkerService({
          id: randomUUID(),
          businessId: input.businessId,
          workerId: input.workerId,
          serviceId: input.serviceId,
          priceOverride: undefined,
          durationOverrideSeconds: undefined,
        });
      });
    },
    async setWeeklyHours(input) {
      await ports.unitOfWork.execute(async () => {
        requireStaff(await ports.store.findStaffAccess(input.businessId, input.actorIdentityId), "configure");
        const worker = await ports.store.getWorker(input.workerId);
        if (!worker || worker.businessId !== input.businessId) {
          throw new ValidationError("worker unavailable");
        }
        await ports.store.replaceWeeklyHours({
          id: randomUUID(),
          businessId: input.businessId,
          workerId: input.workerId,
          weekday: input.weekday,
          startLocal: input.startLocal,
          endLocal: input.endLocal,
        });
      });
    },
    async listAvailability(input) {
      const business = await ports.store.getBusiness(input.businessId);
      if (!business) {
        throw new ValidationError("business not found");
      }
      const terms = await effectiveTerms(ports, input.businessId, input.workerId, input.serviceIds);
      const hours = await ports.store.listWorkingHours(input.workerId);
      const occupied = await ports.store.listOccupancy(input.workerId);
      const starts = listCandidateStarts({
        localDate: input.localDate,
        timeZone: business.timeZone,
        slotIntervalMinutes: business.slotIntervalMinutes,
        durationSeconds: terms.durationSeconds,
        hours,
        occupied,
        workerId: input.workerId,
        now: ports.clock.now(),
      });
      return { starts };
    },
    quote,
    async book(input) {
      return ports.unitOfWork.execute(async () => {
        const existing = await ports.store.findIdempotency(input.businessId, input.idempotencyKey);
        if (existing) {
          requireStaff(await ports.store.findStaffAccess(input.businessId, input.actorIdentityId), "book", input.workerId);
          return { appointmentId: existing };
        }
        requireStaff(await ports.store.findStaffAccess(input.businessId, input.actorIdentityId), "book", input.workerId);
        const quoted = await quote({
          businessId: input.businessId,
          workerId: input.workerId,
          serviceIds: input.serviceIds,
          start: input.start,
        });
        const appointmentId = randomUUID();
        const customerId = randomUUID();
        const revisionId = randomUUID();
        await ports.store.insertCustomer({
          id: customerId,
          businessId: input.businessId,
          name: input.customerName,
          contact: input.customerContact,
        });
        await ports.store.insertAppointment({
          id: appointmentId,
          businessId: input.businessId,
          customerId,
          channel: input.channel ?? "online",
          status: "confirmed",
          createdAt: ports.clock.now(),
        });
        await ports.store.insertRevision({
          id: revisionId,
          businessId: input.businessId,
          appointmentId,
          revisionNumber: 1,
          workerId: input.workerId,
          scheduledStart: quoted.start,
          currency: quoted.currency,
        });
        let position = 1;
        for (const item of quoted.items) {
          await ports.store.insertAppointmentService({
            id: randomUUID(),
            businessId: input.businessId,
            revisionId,
            serviceId: item.serviceId,
            position,
            agreedPrice: item.price,
            agreedDurationSeconds: item.durationSeconds,
          });
          position += 1;
        }
        await ports.store.setCurrentRevision(appointmentId, input.businessId, revisionId);
        await ports.store.insertOccupancy({
          appointmentId,
          businessId: input.businessId,
          workerId: input.workerId,
          start: quoted.start,
          end: quoted.end,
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
  };
}
