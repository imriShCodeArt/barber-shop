import { ValidationError } from "../../errors.js";
import type { ScheduleInterval } from "../../ports/index.js";
import { parseTimeToMinutes, tryZonedLocalToUtc } from "../../time.js";
import { assertLocalDate } from "../checks.js";

const LOCAL_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export function assertWeekday(weekday: number): void {
  if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) {
    throw new ValidationError("invalid weekday");
  }
}

export function assertScheduleIntervals(intervals: ScheduleInterval[]): void {
  const parsed = intervals.map((interval) => {
    if (!LOCAL_TIME.test(interval.startLocal) || !LOCAL_TIME.test(interval.endLocal)) {
      throw new ValidationError("invalid schedule interval");
    }
    const start = parseTimeToMinutes(interval.startLocal);
    const end = parseTimeToMinutes(interval.endLocal);
    if (!(start < end)) {
      throw new ValidationError("invalid schedule interval");
    }
    return { isBreak: interval.isBreak, start, end };
  });
  for (let i = 0; i < parsed.length; i += 1) {
    for (let j = i + 1; j < parsed.length; j += 1) {
      const left = parsed[i];
      const right = parsed[j];
      if (!left || !right || left.isBreak !== right.isBreak) {
        continue;
      }
      if (left.start < right.end && right.start < left.end) {
        throw new ValidationError("schedule intervals overlap");
      }
    }
  }
}

export function assertLocalEndpoints(timeZone: string, localDate: string, intervals: ScheduleInterval[]): void {
  const date = assertLocalDate(localDate);
  for (const interval of intervals) {
    const [startHour, startMinute] = interval.startLocal.split(":").map(Number);
    const [endHour, endMinute] = interval.endLocal.split(":").map(Number);
    if (
      startHour === undefined ||
      startMinute === undefined ||
      endHour === undefined ||
      endMinute === undefined ||
      !tryZonedLocalToUtc(timeZone, date.year, date.month, date.day, startHour, startMinute) ||
      !tryZonedLocalToUtc(timeZone, date.year, date.month, date.day, endHour, endMinute)
    ) {
      throw new ValidationError("nonexistent or ambiguous local time");
    }
  }
}
