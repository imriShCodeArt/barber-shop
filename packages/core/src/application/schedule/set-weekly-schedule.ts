import { randomUUID } from "node:crypto";
import type { OperationalStore, ScheduleInterval } from "../../ports/index.js";
import { requireWorker } from "../require-worker.js";
import type { ApplicationBoundary } from "../types.js";
import type { BookingFit } from "./booking-fit.js";
import { assertScheduleIntervals, assertWeekday } from "./checks.js";
import type { WriteSchedule } from "./write.js";

type WeeklyScheduleInput = Parameters<ApplicationBoundary["setWeeklySchedule"]>[0];

export function weeklyScheduleUseCases(
  store: Pick<OperationalStore, "getWorker" | "replaceWeekdayIntervals">,
  writeSchedule: WriteSchedule,
  { rejectUnlessBookingsFit }: Pick<BookingFit, "rejectUnlessBookingsFit">,
): Pick<ApplicationBoundary, "setWeeklyHours" | "setWeeklySchedule"> {
  async function replaceWeekday(input: Omit<WeeklyScheduleInput, "intervals">, intervals: ScheduleInterval[]): Promise<void> {
    assertWeekday(input.weekday);
    assertScheduleIntervals(intervals);
    await writeSchedule(input, async () => {
      await requireWorker(store, input.businessId, input.workerId);
      await rejectUnlessBookingsFit(input.businessId, input.workerId, (context) => {
        const current = context.weeklyByWorker.get(input.workerId) ?? [];
        context.weeklyByWorker.set(input.workerId, [
          ...current.filter((row) => row.weekday !== input.weekday),
          ...intervals.map((interval) => ({ weekday: input.weekday, ...interval })),
        ]);
      });
      await store.replaceWeekdayIntervals({
        businessId: input.businessId,
        workerId: input.workerId,
        weekday: input.weekday,
        intervals: intervals.map((interval) => ({ id: randomUUID(), ...interval })),
      });
    });
  }

  return {
    async setWeeklyHours(input) {
      await replaceWeekday(input, [{ startLocal: input.startLocal, endLocal: input.endLocal, isBreak: false }]);
    },
    async setWeeklySchedule(input) {
      await replaceWeekday(input, input.intervals);
    },
  };
}
