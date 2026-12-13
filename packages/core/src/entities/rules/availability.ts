import {
  localDateDiffDays,
  minutesSinceMidnight,
  parseLocalDate,
  sameLocalDay,
  weekdayOf,
  zonedLocalToUtc,
  zonedParts,
  type LocalParts,
} from './time.js';

const MINUTE_MS = 60_000;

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
  // The endpoint is exclusive; for example, an appointment may end at midnight.
  const last = zonedParts(new Date(endsAt.getTime() - 1), input.timeZone);
  if (!sameLocalDay(start, last)) {
    return false;
  }
  const firstUtcMinute = Math.floor(startsAt.getTime() / MINUTE_MS);
  const lastUtcMinute = Math.floor((endsAt.getTime() - 1) / MINUTE_MS);
  let firstMinute = minutesSinceMidnight(start);
  let lastMinute = minutesSinceMidnight(last);
  if (lastMinute - firstMinute < lastUtcMinute - firstUtcMinute) {
    // The local clock rolled back. Check the extremes of both sides of the
    // transition as well as the endpoints, so a break cannot hide inside it.
    let before = firstUtcMinute;
    let after = lastUtcMinute;
    while (after - before > 1) {
      const guess = Math.floor((before + after) / 2);
      const parts = zonedParts(new Date(guess * MINUTE_MS), input.timeZone);
      if (
        firstMinute + guess - firstUtcMinute ===
        minutesSinceMidnight(parts) + localDateDiffDays(start, parts) * 1440
      ) {
        before = guess;
      } else {
        after = guess;
      }
    }
    const beforeChange = zonedParts(
      new Date(before * MINUTE_MS),
      input.timeZone,
    );
    const afterChange = zonedParts(new Date(after * MINUTE_MS), input.timeZone);
    if (
      !sameLocalDay(start, beforeChange) ||
      !sameLocalDay(start, afterChange)
    ) {
      return false;
    }
    firstMinute = Math.min(firstMinute, minutesSinceMidnight(afterChange));
    lastMinute = Math.max(lastMinute, minutesSinceMidnight(beforeChange));
  }

  return input.hours.some(
    (work) =>
      work.weekday === start.weekday &&
      work.startMinute <= firstMinute &&
      lastMinute < work.endMinute,
  );
}

export type StartCheckInput = {
  startsAt: Date;
  durationMinutes: number;
  timeZone: string;
  slotIntervalMinutes: number;
  bookingWindowDays: number;
  hours: WorkInterval[];
  /** Non-cancelled appointments, staff time off and business closures. */
  busy: TimeInterval[];
  now: Date;
  /** Staff-entered appointments bypass the customer grid and booking window. */
  manual?: boolean;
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
    startsAt.getTime() % MINUTE_MS !== 0 ||
    (!input.manual &&
      minutesSinceMidnight(local) % input.slotIntervalMinutes !== 0)
  ) {
    return 'off_grid';
  }
  const only = zonedLocalToUtc(timeZone, local, local.hour, local.minute);
  if (only === undefined || only.getTime() !== startsAt.getTime()) {
    return 'repeated_local_time';
  }
  return findAvailableIntervalProblem(input, local);
}

function findAvailableIntervalProblem(
  input: StartCheckInput,
  local: LocalParts,
): StartProblem | undefined {
  const { startsAt, timeZone, now } = input;
  if (
    !input.manual &&
    localDateDiffDays(zonedParts(now, timeZone), local) >
      input.bookingWindowDays
  ) {
    return 'outside_window';
  }
  const interval = {
    startsAt,
    endsAt: new Date(startsAt.getTime() + input.durationMinutes * MINUTE_MS),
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
  const step = input.manual ? 1 : input.slotIntervalMinutes;
  const starts = new Map<number, Date>();
  for (const work of input.hours) {
    if (work.weekday !== weekday) {
      continue;
    }
    const first = Math.ceil(work.startMinute / step) * step;
    for (let minute = first; minute < work.endMinute; minute += step) {
      const hour = Math.floor(minute / 60);
      const nextMinute = minute % 60;
      const startsAt = zonedLocalToUtc(input.timeZone, date, hour, nextMinute);
      if (
        startsAt &&
        input.now < startsAt &&
        findAvailableIntervalProblem(
          { ...input, startsAt },
          { ...date, weekday, hour, minute: nextMinute },
        ) === undefined
      ) {
        starts.set(startsAt.getTime(), startsAt);
      }
    }
  }
  return [...starts.values()].sort((a, b) => a.getTime() - b.getTime());
}
