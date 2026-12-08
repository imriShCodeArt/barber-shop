import { DenialError } from "../../errors.js";
import type { StaffAccessRecord } from "../../ports/store.js";

export type ProtectedOperation = "configure" | "book";

export function requireStaff(access: StaffAccessRecord | undefined, operation: ProtectedOperation, workerId?: string): void {
  if (!access || access.revokedAt) {
    throw new DenialError();
  }
  if (operation === "configure" && access.role !== "owner") {
    throw new DenialError();
  }
  if (operation === "book" && access.appointmentScope === "own_worker" && access.workerId !== workerId) {
    throw new DenialError();
  }
}
