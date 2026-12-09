import { randomUUID } from "node:crypto";
import { ValidationError } from "../../errors.js";
import type { OperationalStore } from "../../ports/index.js";
import { assertLocalDate } from "../checks.js";
import { requireWorker } from "../require-worker.js";
import type { ApplicationBoundary } from "../types.js";
import type { BookingFit } from "./booking-fit.js";
import { assertLocalEndpoints, assertScheduleIntervals } from "./checks.js";
import type { WriteSchedule } from "./write.js";

export function scheduleExceptionUseCases(
  store: Pick<OperationalStore, "getWorker" | "getBusiness" | "upsertScheduleException" | "clearScheduleException">,
  writeSchedule: WriteSchedule,
  { rejectUnlessBookingsFit }: Pick<BookingFit, "rejectUnlessBookingsFit">,
): Pick<ApplicationBoundary, "setScheduleException" | "clearScheduleException"> {
  return {
    async setScheduleException(input) {
      assertScheduleIntervals(input.intervals);
      assertLocalDate(input.localDate);
      await writeSchedule(input, async () => {
        await requireWorker(store, input.businessId, input.workerId);
        const business = await store.getBusiness(input.businessId);
        if (!business) {
          throw new ValidationError("business not found");
        }
        if (input.intervals.length > 0) {
          assertLocalEndpoints(business.timeZone, input.localDate, input.intervals);
        }
        if (!input.isDisruption) {
          await rejectUnlessBookingsFit(input.businessId, input.workerId, (context) => {
            const current = context.exceptionsByWorker.get(input.workerId) ?? [];
            context.exceptionsByWorker.set(input.workerId, [
              ...current.filter((row) => row.localDate !== input.localDate),
              { localDate: input.localDate, isDisruption: false, intervals: input.intervals },
            ]);
          });
        }
        await store.upsertScheduleException({
          id: randomUUID(),
          businessId: input.businessId,
          workerId: input.workerId,
          localDate: input.localDate,
          isDisruption: input.isDisruption,
          intervals: input.intervals.map((interval) => ({ id: randomUUID(), ...interval })),
        });
      });
    },
    async clearScheduleException(input) {
      assertLocalDate(input.localDate);
      await writeSchedule(input, async () => {
        await requireWorker(store, input.businessId, input.workerId);
        await rejectUnlessBookingsFit(input.businessId, input.workerId, (context) => {
          const current = context.exceptionsByWorker.get(input.workerId) ?? [];
          context.exceptionsByWorker.set(
            input.workerId,
            current.filter((row) => row.localDate !== input.localDate),
          );
        });
        await store.clearScheduleException(input.workerId, input.localDate);
      });
    },
  };
}
