import type { OccupiedInterval } from "../booking/overlap.js";
import type { WorkingHourRecord } from "../../ports/store.js";
import { addSeconds, parseLocalDate, parseTimeToMinutes, zonedLocalToUtc, zonedParts } from "../../time.js";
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
}): Date[] {
  const date = parseLocalDate(input.localDate);
  const noon = zonedLocalToUtc(input.timeZone, date.year, date.month, date.day, 12, 0);
  const dayWeekday = zonedParts(noon, input.timeZone).weekday;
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
      const start = zonedLocalToUtc(
        input.timeZone,
        date.year,
        date.month,
        date.day,
        Math.floor(minutes / 60),
        minutes % 60,
      );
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
        })
      ) {
        starts.push(start);
      }
    }
  }
  return starts;
}
