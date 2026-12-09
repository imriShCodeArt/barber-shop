import { DenialError } from "../../errors.js";
import type { StaffAccessRecord } from "../../ports/store.js";

export type ProtectedOperation = "administer" | "configure" | "book" | "directory" | "recover";

export function requireStaff(access: StaffAccessRecord | undefined, operation: ProtectedOperation, workerId?: string): void {
  if (!access || access.revokedAt) {
    throw new DenialError();
  }
  if (operation === "administer" && access.role !== "owner") {
    throw new DenialError();
  }
  if (
    (operation === "configure" || operation === "directory" || operation === "recover") &&
    access.role !== "owner" &&
    access.appointmentScope !== "business"
  ) {
    throw new DenialError();
  }
  if (operation === "book" && access.appointmentScope === "own_worker" && access.workerId !== workerId) {
    throw new DenialError();
  }
}
