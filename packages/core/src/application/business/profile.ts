import { randomUUID } from "node:crypto";
import { ValidationError } from "../../errors.js";
import { requireStaff } from "../../modules/access/authorize.js";
import type { IdentityPort, OperationalStore, UnitOfWork } from "../../ports/index.js";
import { assertText } from "../checks.js";
import type { ApplicationBoundary } from "../types.js";

function assertTimeZone(timeZone: string): void {
  try {
    Intl.DateTimeFormat("en-US", { timeZone }).format();
  } catch {
    throw new ValidationError("invalid time zone");
  }
}

function assertCurrency(currency: string): string {
  const trimmed = currency.trim();
  if (trimmed.length === 0) {
    throw new ValidationError("currency is required");
  }
  return trimmed;
}

function assertPolicy(slotIntervalMinutes: number, bookingHorizonDays: number): void {
  if (!Number.isInteger(slotIntervalMinutes) || slotIntervalMinutes <= 0) {
    throw new ValidationError("slot interval must be positive");
  }
  if (!Number.isInteger(bookingHorizonDays) || bookingHorizonDays <= 0) {
    throw new ValidationError("booking horizon must be positive");
  }
}

export function businessProfileUseCases({ store, identity, unitOfWork }: {
  store: Pick<OperationalStore,
    "insertBusiness" | "insertStaffAccess" | "getBusiness" | "findStaffAccess" | "countAppointments" | "updateBusiness"
  >;
  identity: Pick<IdentityPort, "exists">;
  unitOfWork: UnitOfWork;
}): Pick<ApplicationBoundary, "initializeBusiness" | "readBusiness" | "updateBusinessProfile" | "updateBookingPolicy"> {
  return {
    async initializeBusiness(input) {
      const name = assertText(input.name, "name");
      assertTimeZone(input.timeZone);
      const currency = assertCurrency(input.currency);
      assertPolicy(input.slotIntervalMinutes, input.bookingHorizonDays);
      return unitOfWork.execute(async () => {
        if (!(await identity.exists(input.actorIdentityId))) {
          throw new ValidationError("owner identity is required");
        }
        const businessId = randomUUID();
        await store.insertBusiness({
          id: businessId,
          name,
          timeZone: input.timeZone,
          currency,
          slotIntervalMinutes: input.slotIntervalMinutes,
          bookingHorizonDays: input.bookingHorizonDays,
        });
        await store.insertStaffAccess({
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
    async readBusiness(businessId) {
      const business = await store.getBusiness(businessId);
      if (!business) {
        throw new ValidationError("business not found");
      }
      return business;
    },
    async updateBusinessProfile(input) {
      const name = assertText(input.name, "name");
      assertTimeZone(input.timeZone);
      const currency = assertCurrency(input.currency);
      return unitOfWork.execute(async () => {
        requireStaff(await store.findStaffAccess(input.businessId, input.actorIdentityId), "administer");
        const current = await store.getBusiness(input.businessId);
        if (!current) {
          throw new ValidationError("business not found");
        }
        const localeChanged = input.timeZone !== current.timeZone || currency !== current.currency;
        if (localeChanged && (await store.countAppointments(input.businessId)) > 0) {
          throw new ValidationError("time zone and currency are fixed after appointment history");
        }
        await store.updateBusiness({ ...current, name, timeZone: input.timeZone, currency });
      });
    },
    async updateBookingPolicy(input) {
      assertPolicy(input.slotIntervalMinutes, input.bookingHorizonDays);
      return unitOfWork.execute(async () => {
        requireStaff(await store.findStaffAccess(input.businessId, input.actorIdentityId), "administer");
        const current = await store.getBusiness(input.businessId);
        if (!current) {
          throw new ValidationError("business not found");
        }
        await store.updateBusiness({
          ...current,
          slotIntervalMinutes: input.slotIntervalMinutes,
          bookingHorizonDays: input.bookingHorizonDays,
        });
      });
    },
  };
}
