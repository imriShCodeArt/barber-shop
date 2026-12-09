import { requireStaff } from "../../modules/access/authorize.js";
import type { OperationalStore, UnitOfWork } from "../../ports/index.js";

type ScheduleActor = { businessId: string; actorIdentityId: string };

export function createScheduleWrite(store: Pick<OperationalStore, "findStaffAccess">, unitOfWork: UnitOfWork) {
  return function writeSchedule<T>(actor: ScheduleActor, work: () => Promise<T>): Promise<T> {
    return unitOfWork.execute(async () => {
      requireStaff(await store.findStaffAccess(actor.businessId, actor.actorIdentityId), "configure");
      return work();
    });
  };
}

export type WriteSchedule = ReturnType<typeof createScheduleWrite>;
