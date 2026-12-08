import { occupancyOverlaps, type OccupiedInterval } from "../booking/overlap.js";
import {
  minutesSinceMidnight,
  parseTimeToMinutes,
  sameLocalDay,
  zonedParts,
} from "../../time.js";
import type { WorkingHourRecord } from "../../ports/store.js";

export function intervalFitsHours(input: {
  start: Date;
  end: Date;
  timeZone: string;
  hours: WorkingHourRecord[];
  occupied: OccupiedInterval[];
  workerId: string;
  closures?: { start: Date; end: Date }[];
}): boolean {
  if (!(input.start < input.end)) {
    return false;
  }
  const startParts = zonedParts(input.start, input.timeZone);
  const endParts = zonedParts(input.end, input.timeZone);
  if (!sameLocalDay(startParts, endParts) && minutesSinceMidnight(endParts) !== 0) {
    return false;
  }
  const startMin = minutesSinceMidnight(startParts);
  const endMin =
    sameLocalDay(startParts, endParts) && minutesSinceMidnight(endParts) === 0 && input.end > input.start
      ? 24 * 60
      : minutesSinceMidnight(endParts);
  const work = input.hours.filter((row) => row.weekday === startParts.weekday && !row.isBreak);
  const covered = work.some((row) => {
    const from = parseTimeToMinutes(row.startLocal);
    const to = parseTimeToMinutes(row.endLocal);
    return from <= startMin && endMin <= to;
  });
  if (!covered) {
    return false;
  }
  const breaks = input.hours.filter((row) => row.weekday === startParts.weekday && row.isBreak);
  for (const row of breaks) {
    const from = parseTimeToMinutes(row.startLocal);
    const to = parseTimeToMinutes(row.endLocal);
    if (startMin < to && from < endMin) {
      return false;
    }
  }
  for (const closure of input.closures ?? []) {
    if (input.start < closure.end && closure.start < input.end) {
      return false;
    }
  }
  const candidate: OccupiedInterval = { workerId: input.workerId, start: input.start, end: input.end };
  return !input.occupied.some((row) => occupancyOverlaps(candidate, row));
}
