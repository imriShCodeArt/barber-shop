import { ValidationError } from "../../errors.js";
import { addMoney, type Money } from "../../money.js";
import type { OperationalStore } from "../../ports/index.js";
import type { Quote } from "../types.js";

export async function effectiveTerms(
  store: Pick<OperationalStore, "getWorker" | "getService" | "getWorkerService">,
  businessId: string,
  workerId: string,
  serviceIds: string[],
  preserved?: ReadonlyMap<string, { price: Money; durationSeconds: number }>,
): Promise<{ items: Quote["items"]; durationSeconds: number; total: Money }> {
  if (serviceIds.length === 0) {
    throw new ValidationError("select at least one service");
  }
  const unique = new Set(serviceIds);
  if (unique.size !== serviceIds.length) {
    throw new ValidationError("duplicate service");
  }
  const worker = await store.getWorker(workerId);
  if (!worker?.active || worker.businessId !== businessId) {
    throw new ValidationError("worker unavailable");
  }
  const items: Quote["items"] = [];
  let durationSeconds = 0;
  let total: Money = "0";
  for (const serviceId of serviceIds) {
    const service = await store.getService(serviceId);
    if (!service?.active || service.businessId !== worker.businessId) {
      throw new ValidationError("service unavailable");
    }
    const eligibility = await store.getWorkerService(workerId, serviceId);
    if (!eligibility) {
      throw new ValidationError("worker is not eligible");
    }
    const kept = preserved?.get(serviceId);
    const price = kept?.price ?? eligibility.priceOverride ?? service.defaultPrice;
    const duration = kept?.durationSeconds ?? eligibility.durationOverrideSeconds ?? service.defaultDurationSeconds;
    items.push({ serviceId, price, durationSeconds: duration });
    durationSeconds += duration;
    total = addMoney(total, price);
  }
  return { items, durationSeconds, total };
}
