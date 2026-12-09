import { randomUUID } from "node:crypto";
import { ValidationError } from "../../errors.js";
import { requireStaff } from "../../modules/access/authorize.js";
import type { Clock, IdentityPort, OperationalStore, UnitOfWork } from "../../ports/index.js";
import { requireWorker } from "../require-worker.js";
import type { ApplicationBoundary } from "../types.js";

export function staffAccessUseCases({ store, identity, clock, unitOfWork }: {
  store: Pick<OperationalStore,
    "findStaffAccess" | "getWorker" | "lockActiveOwners" | "updateStaffAccess" | "insertStaffAccess"
  >;
  identity: Pick<IdentityPort, "exists">;
  clock: Clock;
  unitOfWork: UnitOfWork;
}): Pick<ApplicationBoundary, "grantStaffAccess" | "revokeStaffAccess"> {
  async function requireAnotherOwner(businessId: string): Promise<void> {
    const owners = await store.lockActiveOwners(businessId);
    if (owners.length <= 1) {
      throw new ValidationError("last owner cannot be removed");
    }
  }

  return {
    async grantStaffAccess(input) {
      return unitOfWork.execute(async () => {
        requireStaff(await store.findStaffAccess(input.businessId, input.actorIdentityId), "administer");
        if (!(await identity.exists(input.userIdentityId))) {
          throw new ValidationError("identity not found");
        }
        if (input.appointmentScope === "own_worker" && !input.workerId) {
          throw new ValidationError("own-worker access requires a worker");
        }
        if (input.workerId) {
          await requireWorker(store, input.businessId, input.workerId);
        }
        const existing = await store.findStaffAccess(input.businessId, input.userIdentityId);
        if (existing?.role === "owner" && !existing.revokedAt && input.role !== "owner") {
          await requireAnotherOwner(input.businessId);
        }
        const next = {
          id: existing?.id ?? randomUUID(),
          businessId: input.businessId,
          userIdentityId: input.userIdentityId,
          role: input.role,
          appointmentScope: input.appointmentScope,
          workerId: input.workerId,
          revokedAt: undefined,
        };
        if (existing) {
          await store.updateStaffAccess(next);
        } else {
          await store.insertStaffAccess(next);
        }
      });
    },
    async revokeStaffAccess(input) {
      return unitOfWork.execute(async () => {
        requireStaff(await store.findStaffAccess(input.businessId, input.actorIdentityId), "administer");
        const existing = await store.findStaffAccess(input.businessId, input.userIdentityId);
        if (!existing || existing.revokedAt) {
          return;
        }
        if (existing.role === "owner") {
          await requireAnotherOwner(input.businessId);
        }
        await store.updateStaffAccess({ ...existing, revokedAt: clock.now() });
      });
    },
  };
}
