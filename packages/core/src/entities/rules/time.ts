const WEEKDAY_TO_ISO: Record<string, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;
const formatters = new Map<string, Intl.DateTimeFormat>();

export type LocalDate = { year: number; month: number; day: number };

export type LocalParts = LocalDate & {
  hour: number;
  minute: number;
  /** ISO weekday: Monday is 1, Sunday is 7. */
  weekday: number;
};

/** The wall-clock reading of an instant in a time zone. */
export function zonedParts(date: Date, timeZone: string): LocalParts {
  let format = formatters.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'short',
      era: 'short',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    formatters.set(timeZone, format);
  }
  const bag: Record<string, string> = {};
  for (const part of format.formatToParts(date)) {
    if (part.type !== 'literal') {
      bag[part.type] = part.value;
    }
  }
  const weekday = WEEKDAY_TO_ISO[bag['weekday'] ?? ''];
  if (weekday === undefined) {
    throw new Error('Unknown weekday');
  }
  return {
    year: bag['era'] === 'BC' ? 1 - Number(bag['year']) : Number(bag['year']),
    month: Number(bag['month']),
    day: Number(bag['day']),
    hour: Number(bag['hour']) % 24,
    minute: Number(bag['minute']),
    weekday,
  };
}

export function minutesSinceMidnight(parts: LocalParts): number {
  return parts.hour * 60 + parts.minute;
}

export function sameLocalDay(a: LocalDate, b: LocalDate): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

/** ISO weekday of a calendar date: Monday is 1, Sunday is 7. */
export function weekdayOf(date: LocalDate): number {
  const day = new Date(utcWallClock(date)).getUTCDay();
  return day === 0 ? 7 : day;
}

export function parseLocalDate(value: string): LocalDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    throw new Error('Invalid local date');
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

/** A calendar date as YYYY-MM-DD. */
export function formatLocalDate(date: LocalDate): string {
  return new Date(utcWallClock(date)).toISOString().split('T')[0]!;
}

/** The calendar date a number of days later. Days past the end of a month roll over. */
export function addDays(date: LocalDate, days: number): LocalDate {
  const later = new Date(utcWallClock(date) + days * DAY_MS);
  return {
    year: later.getUTCFullYear(),
    month: later.getUTCMonth() + 1,
    day: later.getUTCDate(),
  };
}

/** Whole calendar days from one local date to another. */
export function localDateDiffDays(from: LocalDate, to: LocalDate): number {
  return (utcWallClock(to) - utcWallClock(from)) / DAY_MS;
}

function utcWallClock(date: LocalDate, hour = 0, minute = 0): number {
  // Date.UTC treats years 0–99 as 1900–1999.
  const utc = new Date(0);
  utc.setUTCFullYear(date.year, date.month - 1, date.day);
  return utc.setUTCHours(hour, minute, 0, 0);
}

function offsetMs(date: Date, timeZone: string): number {
  const local = zonedParts(date, timeZone);
  const asUtc = utcWallClock(local, local.hour, local.minute);
  return asUtc - Math.floor(date.getTime() / MINUTE_MS) * MINUTE_MS;
}

function reads(
  parts: LocalParts,
  date: LocalDate,
  hour: number,
  minute: number,
): boolean {
  return (
    sameLocalDay(parts, date) && parts.hour === hour && parts.minute === minute
  );
}

/**
 * The instant at which a time zone's clock shows the given local time.
 * Returns undefined when a daylight-saving change skips that local time or
 * repeats it, because then no single instant matches.
 */
export function zonedLocalToUtc(
  timeZone: string,
  date: LocalDate,
  hour: number,
  minute: number,
): Date | undefined {
  const matches = matchingInstants(timeZone, date, hour, minute);
  return matches.length === 1 ? matches[0] : undefined;
}

function matchingInstants(
  timeZone: string,
  date: LocalDate,
  hour: number,
  minute: number,
): Date[] {
  const asUtc = utcWallClock(date, hour, minute);
  // Sample far enough to find both offsets even for shifts larger than one hour.
  const offsets = new Set(
    [-1.5 * DAY_MS, 0, 1.5 * DAY_MS].map((delta) =>
      offsetMs(new Date(asUtc + delta), timeZone),
    ),
  );
  return [...offsets]
    .map((offset) => new Date(asUtc - offset))
    .filter((instant) =>
      reads(zonedParts(instant, timeZone), date, hour, minute),
    )
    .sort((a, b) => a.getTime() - b.getTime());
}

function startOfLocalDate(date: LocalDate, timeZone: string): Date {
  const midnight = matchingInstants(timeZone, date, 0, 0)[0];
  if (midnight !== undefined) {
    return midnight;
  }
  // Midnight can be skipped. Find the first real instant on or after this date.
  const asUtc = utcWallClock(date);
  let before = asUtc - DAY_MS;
  let after = asUtc + DAY_MS;
  while (after - before > 1) {
    const guess = Math.floor((before + after) / 2);
    if (localDateDiffDays(date, zonedParts(new Date(guess), timeZone)) >= 0) {
      after = guess;
    } else {
      before = guess;
    }
  }
  return new Date(after);
}

/** The actual length of a local day varies when clocks change at any hour. */
export function localDayRange(
  date: LocalDate,
  timeZone: string,
): { startsAt: Date; endsAt: Date } {
  return {
    startsAt: startOfLocalDate(date, timeZone),
    endsAt: startOfLocalDate(addDays(date, 1), timeZone),
  };
}
