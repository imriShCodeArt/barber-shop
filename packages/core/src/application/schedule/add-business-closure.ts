import { randomUUID } from "node:crypto";
import { ValidationError } from "../../errors.js";
import type { OperationalStore } from "../../ports/index.js";
import type { ApplicationBoundary } from "../types.js";
import type { BookingFit } from "./booking-fit.js";
import type { WriteSchedule } from "./write.js";

export function createAddBusinessClosure(
  store: Pick<OperationalStore, "insertClosure">,
  writeSchedule: WriteSchedule,
  { rejectUnlessBookingsFit }: Pick<BookingFit, "rejectUnlessBookingsFit">,
): ApplicationBoundary["addBusinessClosure"] {
  return async function addBusinessClosure(input) {
    if (!(input.start < input.end)) {
      throw new ValidationError("invalid closure");
    }
    return writeSchedule(input, async () => {
      if (!input.isDisruption) {
        await rejectUnlessBookingsFit(input.businessId, undefined, (context) => {
          context.closures = [...context.closures, { start: input.start, end: input.end }];
        });
      }
      const closureId = randomUUID();
      await store.insertClosure({
        id: closureId,
        businessId: input.businessId,
        start: input.start,
        end: input.end,
        isDisruption: input.isDisruption,
      });
      return { closureId };
    });
  };
}
