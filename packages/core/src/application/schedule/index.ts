import type { CorePorts } from "../../ports/index.js";
import { createAddBusinessClosure } from "./add-business-closure.js";
import { createBookingFit } from "./booking-fit.js";
import { createListAffectedAppointments } from "./list-affected-appointments.js";
import { scheduleExceptionUseCases } from "./schedule-exceptions.js";
import { weeklyScheduleUseCases } from "./set-weekly-schedule.js";
import { createScheduleWrite } from "./write.js";

export function scheduleUseCases({ store, unitOfWork }: Pick<CorePorts, "store" | "unitOfWork">) {
  const bookingFit = createBookingFit(store);
  const writeSchedule = createScheduleWrite(store, unitOfWork);
  return {
    ...weeklyScheduleUseCases(store, writeSchedule, bookingFit),
    ...scheduleExceptionUseCases(store, writeSchedule, bookingFit),
    addBusinessClosure: createAddBusinessClosure(store, writeSchedule, bookingFit),
    listAffectedAppointments: createListAffectedAppointments(store, bookingFit),
  };
}
