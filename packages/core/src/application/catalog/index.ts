import { randomUUID } from "node:crypto";
import { ValidationError } from "../../errors.js";
import { parseMoney, type Money } from "../../money.js";
import { requireStaff } from "../../modules/access/authorize.js";
import type { Clock, OperationalStore, UnitOfWork } from "../../ports/index.js";
import { assertText } from "../checks.js";
import { requireWorker } from "../require-worker.js";
import type { ApplicationBoundary } from "../types.js";
import { effectiveTerms } from "./effective-terms.js";

function assertPrice(price: string): void {
  try {
    parseMoney(price);
  } catch {
    throw new ValidationError("invalid price");
  }
}

function assertDuration(durationSeconds: number): void {
  if (!Number.isInteger(durationSeconds) || durationSeconds <= 0) {
    throw new ValidationError("duration must be positive");
  }
}

function assertOptionalTerms(priceOverride: Money | undefined, durationOverrideSeconds: number | undefined): void {
  if (priceOverride !== undefined) {
    assertPrice(priceOverride);
  }
  if (durationOverrideSeconds !== undefined) {
    assertDuration(durationOverrideSeconds);
  }
}

export function catalogUseCases({ store, clock, unitOfWork }: {
  store: Pick<OperationalStore,
    | "findStaffAccess"
    | "getWorker" | "insertWorker" | "updateWorker"
    | "getCategory" | "insertCategory"
    | "getService" | "insertService" | "updateService"
    | "getWorkerService" | "insertWorkerService" | "updateWorkerService" | "deleteWorkerService"
    | "listFutureConfirmedItems" | "getBusiness"
  >;
  clock: Clock;
  unitOfWork: UnitOfWork;
}): Pick<
  ApplicationBoundary,
  | "addWorker" | "updateWorker" | "setWorkerActive"
  | "addServiceCategory" | "addService" | "updateService"
  | "assignWorkerService" | "updateWorkerService" | "removeWorkerService" | "readEffectiveTerms"
> {
  function writeCatalog<T>(actor: { businessId: string; actorIdentityId: string }, work: () => Promise<T>): Promise<T> {
    return unitOfWork.execute(async () => {
      requireStaff(await store.findStaffAccess(actor.businessId, actor.actorIdentityId), "configure");
      return work();
    });
  }

  async function requireCategory(businessId: string, categoryId: string | undefined): Promise<void> {
    if (!categoryId) {
      return;
    }
    const category = await store.getCategory(categoryId);
    if (!category || category.businessId !== businessId) {
      throw new ValidationError("category unavailable");
    }
  }

  async function requireService(businessId: string, serviceId: string) {
    const service = await store.getService(serviceId);
    if (!service || service.businessId !== businessId) {
      throw new ValidationError("service unavailable");
    }
    return service;
  }

  async function assertFutureBookingsAllow(businessId: string, blocked: (item: { workerId: string; serviceId: string }) => boolean): Promise<void> {
    const items = await store.listFutureConfirmedItems(businessId, clock.now());
    if (items.some(blocked)) {
      throw new ValidationError("resolve future bookings first");
    }
  }

  return {
    async addWorker(input) {
      const displayName = assertText(input.displayName, "display name");
      return writeCatalog(input, async () => {
        const workerId = randomUUID();
        await store.insertWorker({
          id: workerId,
          businessId: input.businessId,
          displayName,
          active: true,
        });
        return { workerId };
      });
    },
    async updateWorker(input) {
      const displayName = assertText(input.displayName, "display name");
      return writeCatalog(input, async () => {
        const worker = await requireWorker(store, input.businessId, input.workerId);
        await store.updateWorker({ ...worker, displayName });
      });
    },
    async setWorkerActive(input) {
      return writeCatalog(input, async () => {
        const worker = await requireWorker(store, input.businessId, input.workerId);
        if (!input.active) {
          await assertFutureBookingsAllow(input.businessId, (item) => item.workerId === input.workerId);
        }
        await store.updateWorker({ ...worker, active: input.active });
      });
    },
    async addServiceCategory(input) {
      const name = assertText(input.name, "name");
      return writeCatalog(input, async () => {
        const categoryId = randomUUID();
        await store.insertCategory({ id: categoryId, businessId: input.businessId, name });
        return { categoryId };
      });
    },
    async addService(input) {
      const name = assertText(input.name, "name");
      assertPrice(input.price);
      assertDuration(input.durationSeconds);
      return writeCatalog(input, async () => {
        await requireCategory(input.businessId, input.categoryId);
        const serviceId = randomUUID();
        await store.insertService({
          id: serviceId,
          businessId: input.businessId,
          categoryId: input.categoryId,
          name,
          defaultPrice: input.price,
          defaultDurationSeconds: input.durationSeconds,
          active: true,
        });
        return { serviceId };
      });
    },
    async updateService(input) {
      const name = assertText(input.name, "name");
      assertPrice(input.price);
      assertDuration(input.durationSeconds);
      return writeCatalog(input, async () => {
        const service = await requireService(input.businessId, input.serviceId);
        await requireCategory(input.businessId, input.categoryId);
        if (!input.active) {
          await assertFutureBookingsAllow(input.businessId, (item) => item.serviceId === input.serviceId);
        }
        await store.updateService({
          ...service,
          name,
          defaultPrice: input.price,
          defaultDurationSeconds: input.durationSeconds,
          active: input.active,
          categoryId: input.categoryId,
        });
      });
    },
    async assignWorkerService(input) {
      assertOptionalTerms(input.priceOverride, input.durationOverrideSeconds);
      return writeCatalog(input, async () => {
        await requireWorker(store, input.businessId, input.workerId);
        await requireService(input.businessId, input.serviceId);
        if (await store.getWorkerService(input.workerId, input.serviceId)) {
          throw new ValidationError("already eligible");
        }
        await store.insertWorkerService({
          id: randomUUID(),
          businessId: input.businessId,
          workerId: input.workerId,
          serviceId: input.serviceId,
          priceOverride: input.priceOverride,
          durationOverrideSeconds: input.durationOverrideSeconds,
        });
      });
    },
    async updateWorkerService(input) {
      assertOptionalTerms(input.priceOverride, input.durationOverrideSeconds);
      return writeCatalog(input, async () => {
        await requireWorker(store, input.businessId, input.workerId);
        await requireService(input.businessId, input.serviceId);
        const existing = await store.getWorkerService(input.workerId, input.serviceId);
        if (!existing) {
          throw new ValidationError("worker is not eligible");
        }
        await store.updateWorkerService({
          workerId: input.workerId,
          serviceId: input.serviceId,
          priceOverride: input.priceOverride,
          durationOverrideSeconds: input.durationOverrideSeconds,
        });
      });
    },
    async removeWorkerService(input) {
      return writeCatalog(input, async () => {
        await assertFutureBookingsAllow(
          input.businessId,
          (item) => item.workerId === input.workerId && item.serviceId === input.serviceId,
        );
        await store.deleteWorkerService(input.workerId, input.serviceId);
      });
    },
    async readEffectiveTerms(input) {
      const business = await store.getBusiness(input.businessId);
      if (!business) {
        throw new ValidationError("business not found");
      }
      const terms = await effectiveTerms(store, input.businessId, input.workerId, input.serviceIds);
      return { currency: business.currency, ...terms };
    },
  };
}
