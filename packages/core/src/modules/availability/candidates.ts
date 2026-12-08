import type { OccupiedInterval } from "../booking/overlap.js";
import type { WorkingHourRecord } from "../../ports/store.js";
import { addSeconds, parseLocalDate, parseTimeToMinutes, tryZonedLocalToUtc, zonedParts } from "../../time.js";
import { intervalFitsHours } from "./fit.js";

export function listCandidateStarts(input: {
  localDate: string;
  timeZone: string;
  slotIntervalMinutes: number;
  durationSeconds: number;
  hours: WorkingHourRecord[];
  occupied: OccupiedInterval[];
  workerId: string;
  now: Date;
  closures?: { start: Date; end: Date }[];
}): Date[] {
  const date = parseLocalDate(input.localDate);
  let dayWeekday: number | undefined;
  for (let hour = 0; hour < 24; hour += 1) {
    const probe = tryZonedLocalToUtc(input.timeZone, date.year, date.month, date.day, hour, 0);
    if (!probe) {
      continue;
    }
    const parts = zonedParts(probe, input.timeZone);
    if (parts.year === date.year && parts.month === date.month && parts.day === date.day) {
      dayWeekday = parts.weekday;
      break;
    }
  }
  if (dayWeekday === undefined) {
    return [];
  }
  const periods = input.hours.filter((row) => row.weekday === dayWeekday && !row.isBreak);
  const durationMinutes = Math.ceil(input.durationSeconds / 60);
  const starts: Date[] = [];
  for (const period of periods) {
    const from = parseTimeToMinutes(period.startLocal);
    const to = parseTimeToMinutes(period.endLocal);
    for (let minutes = from; minutes + durationMinutes <= to; minutes += input.slotIntervalMinutes) {
      if (minutes % input.slotIntervalMinutes !== 0) {
        continue;
      }
      const start = tryZonedLocalToUtc(
        input.timeZone,
        date.year,
        date.month,
        date.day,
        Math.floor(minutes / 60),
        minutes % 60,
      );
      if (!start) {
        continue;
      }
      if (!(input.now < start)) {
        continue;
      }
      const end = addSeconds(start, input.durationSeconds);
      if (
        intervalFitsHours({
          start,
          end,
          timeZone: input.timeZone,
          hours: input.hours,
          occupied: input.occupied,
          workerId: input.workerId,
          closures: input.closures,
        })
      ) {
        starts.push(start);
      }
    }
  }
  return starts;
}
