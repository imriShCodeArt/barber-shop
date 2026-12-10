import {
  localDateDiffDays,
  minutesSinceMidnight,
  parseLocalDate,
  sameLocalDay,
  weekdayOf,
  zonedLocalToUtc,
  zonedParts,
} from './time.js';

/** A stretch of working time on one weekday, in minutes since local midnight. */
export type WorkInterval = {
  weekday: number;
  startMinute: number;
  endMinute: number;
};

export type TimeInterval = { startsAt: Date; endsAt: Date };

/** Why a start time cannot be booked. */
export type StartProblem =
  | 'past'
  | 'off_grid'
  | 'repeated_local_time'
  | 'outside_window'
  | 'outside_hours'
  | 'taken';

/** Intervals that only touch at their ends do not overlap. */
export function intervalsOverlap(a: TimeInterval, b: TimeInterval): boolean {
  return a.startsAt < b.endsAt && b.startsAt < a.endsAt;
}

/** Whether the whole interval lies inside one stretch of working time. */
export function fitsWorkingHours(input: {
  interval: TimeInterval;
  timeZone: string;
  hours: WorkInterval[];
}): boolean {
  const { startsAt, endsAt } = input.interval;
  if (!(startsAt < endsAt)) {
    return false;
  }
  const start = zonedParts(startsAt, input.timeZone);
  const end = zonedParts(endsAt, input.timeZone);
  const startMinute = minutesSinceMidnight(start);
  let endMinute = minutesSinceMidnight(end);
  if (!sameLocalDay(start, end)) {
    // An appointment may end exactly at midnight, and no later.
    if (endMinute !== 0 || localDateDiffDays(start, end) !== 1) {
      return false;
    }
    endMinute = 24 * 60;
  }
  return input.hours.some(
    (work) =>
      work.weekday === start.weekday &&
      work.startMinute <= startMinute &&
      endMinute <= work.endMinute,
  );
}

export type StartCheckInput = {
  startsAt: Date;
  durationMinutes: number;
  timeZone: string;
  slotIntervalMinutes: number;
  bookingWindowDays: number;
  hours: WorkInterval[];
  /** Appointments of the same staff member that are not cancelled. */
  busy: TimeInterval[];
  now: Date;
};

/** Returns the first rule the start time breaks, or undefined when it is free. */
export function findStartProblem(
  input: StartCheckInput,
): StartProblem | undefined {
  const { startsAt, timeZone, now } = input;
  if (!(now < startsAt)) {
    return 'past';
  }
  const local = zonedParts(startsAt, timeZone);
  if (
    startsAt.getTime() % 60_000 !== 0 ||
    minutesSinceMidnight(local) % input.slotIntervalMinutes !== 0
  ) {
    return 'off_grid';
  }
  const only = zonedLocalToUtc(timeZone, local, local.hour, local.minute);
  if (only === undefined || only.getTime() !== startsAt.getTime()) {
    return 'repeated_local_time';
  }
  const daysAhead = localDateDiffDays(zonedParts(now, timeZone), local);
  if (daysAhead > input.bookingWindowDays) {
    return 'outside_window';
  }
  const interval = {
    startsAt,
    endsAt: new Date(startsAt.getTime() + input.durationMinutes * 60_000),
  };
  if (!fitsWorkingHours({ interval, timeZone, hours: input.hours })) {
    return 'outside_hours';
  }
  if (input.busy.some((other) => intervalsOverlap(interval, other))) {
    return 'taken';
  }
  return undefined;
}

/** The free start times on one local date, in order. */
export function listFreeStarts(
  input: Omit<StartCheckInput, 'startsAt'> & { localDate: string },
): Date[] {
  const date = parseLocalDate(input.localDate);
  const weekday = weekdayOf(date);
  const step = input.slotIntervalMinutes;
  const starts: Date[] = [];
  for (const work of input.hours) {
    if (work.weekday !== weekday) {
      continue;
    }
    const first = Math.ceil(work.startMinute / step) * step;
    for (
      let minute = first;
      minute + input.durationMinutes <= work.endMinute;
      minute += step
    ) {
      const startsAt = zonedLocalToUtc(
        input.timeZone,
        date,
        Math.floor(minute / 60),
        minute % 60,
      );
      if (startsAt && findStartProblem({ ...input, startsAt }) === undefined) {
        starts.push(startsAt);
      }
    }
  }
  return starts.sort((a, b) => a.getTime() - b.getTime());
}
