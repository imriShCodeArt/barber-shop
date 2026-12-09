import { ScheduleConflictError, ValidationError } from "../../errors.js";
import { intervalFitsHours } from "../../modules/availability/fit.js";
import { hoursForDate } from "../../modules/availability/hours.js";
import type {
  ConfirmedOccupancy,
  OperationalStore,
  ScheduleExceptionRecord,
  WorkingHourRecord,
} from "../../ports/index.js";
import { formatLocalDate, zonedParts } from "../../time.js";

type FitContext = {
  timeZone: string;
  weeklyByWorker: Map<string, WorkingHourRecord[]>;
  exceptionsByWorker: Map<string, ScheduleExceptionRecord[]>;
  closures: { start: Date; end: Date }[];
  occupancy: ConfirmedOccupancy[];
};

function appointmentFits(appointment: ConfirmedOccupancy, context: FitContext): boolean {
  const weekly = context.weeklyByWorker.get(appointment.workerId) ?? [];
  const exceptions = context.exceptionsByWorker.get(appointment.workerId) ?? [];
  const parts = zonedParts(appointment.start, context.timeZone);
  const localDate = formatLocalDate(parts);
  const exception = exceptions.find((row) => row.localDate === localDate);
  const hours = hoursForDate(weekly, parts.weekday, exception ? exception.intervals : undefined);
  const occupied = context.occupancy
    .filter((row) => row.workerId === appointment.workerId && row.appointmentId !== appointment.appointmentId)
    .map((row) => ({ workerId: row.workerId, start: row.start, end: row.end }));
  return intervalFitsHours({
    start: appointment.start,
    end: appointment.end,
    timeZone: context.timeZone,
    hours,
    occupied,
    workerId: appointment.workerId,
    closures: context.closures,
  });
}

export function createBookingFit(
  store: Pick<OperationalStore,
    "getBusiness" | "listConfirmedOccupancy" | "listWorkingHours" | "listScheduleExceptions" | "listClosures"
  >,
) {
  async function loadFitContext(businessId: string): Promise<FitContext> {
    const business = await store.getBusiness(businessId);
    if (!business) {
      throw new ValidationError("business not found");
    }
    const occupancy = await store.listConfirmedOccupancy(businessId);
    const workerIds = [...new Set(occupancy.map((row) => row.workerId))];
    const weeklyByWorker = new Map<string, WorkingHourRecord[]>();
    const exceptionsByWorker = new Map<string, ScheduleExceptionRecord[]>();
    for (const workerId of workerIds) {
      weeklyByWorker.set(workerId, await store.listWorkingHours(workerId));
      exceptionsByWorker.set(workerId, await store.listScheduleExceptions(workerId));
    }
    const closures = await store.listClosures(businessId);
    return { timeZone: business.timeZone, weeklyByWorker, exceptionsByWorker, closures, occupancy };
  }

  return {
    async rejectUnlessBookingsFit(
      businessId: string,
      workerId: string | undefined,
      applyChange: (context: FitContext) => void,
    ): Promise<void> {
      const context = await loadFitContext(businessId);
      if (workerId && !context.weeklyByWorker.has(workerId)) {
        context.weeklyByWorker.set(workerId, await store.listWorkingHours(workerId));
        context.exceptionsByWorker.set(workerId, await store.listScheduleExceptions(workerId));
      }
      applyChange(context);
      const relevant = workerId ? context.occupancy.filter((row) => row.workerId === workerId) : context.occupancy;
      const conflicts = relevant.filter((appointment) => !appointmentFits(appointment, context));
      if (conflicts.length) throw new ScheduleConflictError(conflicts.map(({ appointmentId, start }) => ({ appointmentId, start })));
    },
    async findAffectedAppointments(businessId: string): Promise<ConfirmedOccupancy[]> {
      const context = await loadFitContext(businessId);
      return context.occupancy.filter((appointment) => !appointmentFits(appointment, context));
    },
  };
}

export type BookingFit = ReturnType<typeof createBookingFit>;
