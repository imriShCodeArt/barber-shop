import { ValidationError } from "../errors.js";
import type { OperationalStore } from "../ports/index.js";

export async function requireWorker(store: Pick<OperationalStore, "getWorker">, businessId: string, workerId: string) {
  const worker = await store.getWorker(workerId);
  if (!worker || worker.businessId !== businessId) {
    throw new ValidationError("worker unavailable");
  }
  return worker;
}
