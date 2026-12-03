import type { WeeklyWindow } from "../availability/types";
import {
  addDays,
  civilDateInZone,
  weekday,
  zonedCivilTimeToUtc,
  type CivilDate,
} from "./time";

export interface TimeSlot {
  startsAt: Date;
  endsAt: Date;
}

export function overlaps(left: TimeSlot, right: TimeSlot): boolean {
  return left.startsAt < right.endsAt && right.startsAt < left.endsAt;
}

export function getAvailableSlots(input: {
  date: CivilDate;
  timeZone: string;
  durationMinutes: number;
  intervalMinutes: number;
  windows: WeeklyWindow[];
  busy: TimeSlot[];
  now?: Date;
  minimumNoticeMinutes?: number;
}): TimeSlot[] {
  const now = input.now ?? new Date();
  const earliest = now.getTime() + (input.minimumNoticeMinutes ?? 0) * 60_000;
  const day = weekday(input.date);
  const windows = input.windows
    .filter((window) => window.dayOfWeek === day)
    .sort((left, right) => left.startMinute - right.startMinute);
  const slots: TimeSlot[] = [];

  for (const window of windows) {
    for (
      let minute = window.startMinute;
      minute + input.durationMinutes <= window.endMinute;
      minute += input.intervalMinutes
    ) {
      const startsAt = zonedCivilTimeToUtc(input.date, minute, input.timeZone);
      const endsAt = new Date(startsAt.getTime() + input.durationMinutes * 60_000);
      if (startsAt.getTime() < earliest) continue;

      const slot = { startsAt, endsAt };
      if (input.busy.some((item) => overlaps(slot, item))) continue;
      slots.push(slot);
    }
  }

  return slots;
}

export function upcomingOpenDates(input: {
  timeZone: string;
  windows: WeeklyWindow[];
  count: number;
  maxAdvanceDays: number;
  now?: Date;
}): CivilDate[] {
  const start = civilDateInZone(input.now ?? new Date(), input.timeZone);
  const openDays = new Set(input.windows.map((window) => window.dayOfWeek));
  const dates: CivilDate[] = [];

  for (let offset = 0; offset <= input.maxAdvanceDays && dates.length < input.count; offset += 1) {
    const date = addDays(start, offset);
    if (openDays.has(weekday(date))) dates.push(date);
  }

  return dates;
}
