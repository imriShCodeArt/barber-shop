import { DenialError } from "../../errors.js";
import type { OperationalStore } from "../../ports/index.js";
import type { ApplicationBoundary } from "../types.js";
import type { BookingFit } from "./booking-fit.js";

export function createListAffectedAppointments(
  store: Pick<OperationalStore, "findStaffAccess">,
  { findAffectedAppointments }: Pick<BookingFit, "findAffectedAppointments">,
): ApplicationBoundary["listAffectedAppointments"] {
  return async function listAffectedAppointments(input) {
    const access = await store.findStaffAccess(input.businessId, input.actorIdentityId);
    if (!access || access.revokedAt) {
      throw new DenialError();
    }
    const affected = await findAffectedAppointments(input.businessId);
    const visible =
      access.appointmentScope === "own_worker" ? affected.filter((row) => row.workerId === access.workerId) : affected;
    return visible.map((row) => ({
      appointmentId: row.appointmentId,
      workerId: row.workerId,
      start: row.start,
      end: row.end,
    }));
  };
}
