const WEEKDAY_TO_ISO: Record<string, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};

export type LocalDate = { year: number; month: number; day: number };

export type LocalParts = LocalDate & {
  hour: number;
  minute: number;
  /** ISO weekday: Monday is 1, Sunday is 7. */
  weekday: number;
};

/** The wall-clock reading of an instant in a time zone. */
export function zonedParts(date: Date, timeZone: string): LocalParts {
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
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
    year: Number(bag['year']),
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
  const day = new Date(
    Date.UTC(date.year, date.month - 1, date.day),
  ).getUTCDay();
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
  return new Date(Date.UTC(date.year, date.month - 1, date.day))
    .toISOString()
    .slice(0, 10);
}

/** The calendar date a number of days later. Days past the end of a month roll over. */
export function addDays(date: LocalDate, days: number): LocalDate {
  const later = new Date(Date.UTC(date.year, date.month - 1, date.day + days));
  return {
    year: later.getUTCFullYear(),
    month: later.getUTCMonth() + 1,
    day: later.getUTCDate(),
  };
}

/** Whole calendar days from one local date to another. */
export function localDateDiffDays(from: LocalDate, to: LocalDate): number {
  const a = Date.UTC(from.year, from.month - 1, from.day);
  const b = Date.UTC(to.year, to.month - 1, to.day);
  return Math.round((b - a) / 86_400_000);
}

function offsetMs(date: Date, timeZone: string): number {
  const local = zonedParts(date, timeZone);
  const asUtc = Date.UTC(
    local.year,
    local.month - 1,
    local.day,
    local.hour,
    local.minute,
  );
  return asUtc - Math.floor(date.getTime() / 60_000) * 60_000;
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
  const asUtc = Date.UTC(date.year, date.month - 1, date.day, hour, minute);
  let instant = new Date(asUtc);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    instant = new Date(asUtc - offsetMs(instant, timeZone));
  }
  if (!reads(zonedParts(instant, timeZone), date, hour, minute)) {
    return undefined;
  }
  const current = offsetMs(instant, timeZone);
  for (const delta of [-3_600_000, 3_600_000]) {
    const offset = offsetMs(new Date(instant.getTime() + delta), timeZone);
    if (offset === current) {
      continue;
    }
    const other = new Date(asUtc - offset);
    if (
      other.getTime() !== instant.getTime() &&
      reads(zonedParts(other, timeZone), date, hour, minute)
    ) {
      return undefined;
    }
  }
  return instant;
}
