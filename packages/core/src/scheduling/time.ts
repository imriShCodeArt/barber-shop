import { DomainError } from "../errors";

export interface CivilDate {
  year: number;
  month: number;
  day: number;
}

export function parseCivilDate(value: string): CivilDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const yearText = match?.[1];
  const monthText = match?.[2];
  const dayText = match?.[3];

  if (!yearText || !monthText || !dayText) {
    throw new DomainError("INVALID_DATE", "השתמשו בתאריך בפורמט YYYY-MM-DD.");
  }

  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const check = new Date(Date.UTC(year, month - 1, day));

  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new DomainError("INVALID_DATE", "התאריך הזה לא קיים.");
  }

  return { year, month, day };
}

export function civilDateToString(date: CivilDate): string {
  const month = String(date.month).padStart(2, "0");
  const day = String(date.day).padStart(2, "0");
  return `${date.year}-${month}-${day}`;
}

export function addDays(date: CivilDate, days: number): CivilDate {
  const shifted = new Date(Date.UTC(date.year, date.month - 1, date.day + days));
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

export function weekday(date: CivilDate): number {
  return new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay();
}

export function daysBetween(from: CivilDate, to: CivilDate): number {
  const start = Date.UTC(from.year, from.month - 1, from.day);
  const end = Date.UTC(to.year, to.month - 1, to.day);
  return Math.round((end - start) / 86_400_000);
}

function zonedParts(instant: Date, timeZone: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-US", { timeZone, ...options }).formatToParts(instant);
}

function partValue(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): number {
  const value = parts.find((part) => part.type === type)?.value;
  if (!value) {
    throw new DomainError("TIMEZONE", `Could not read ${type} in ${type}.`);
  }
  return Number(value);
}

export function timeZoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = zonedParts(instant, timeZone, {
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const asUtc = Date.UTC(
    partValue(parts, "year"),
    partValue(parts, "month") - 1,
    partValue(parts, "day"),
    partValue(parts, "hour"),
    partValue(parts, "minute"),
    partValue(parts, "second"),
  );
  return asUtc - instant.getTime();
}

export function civilDateInZone(instant: Date, timeZone: string): CivilDate {
  const parts = zonedParts(instant, timeZone, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return {
    year: partValue(parts, "year"),
    month: partValue(parts, "month"),
    day: partValue(parts, "day"),
  };
}

export function zonedCivilTimeToUtc(date: CivilDate, minuteOfDay: number, timeZone: string): Date {
  const hour = Math.floor(minuteOfDay / 60);
  const minute = minuteOfDay % 60;
  const guess = new Date(Date.UTC(date.year, date.month - 1, date.day, hour, minute, 0));
  const offset = timeZoneOffsetMs(guess, timeZone);
  const corrected = new Date(guess.getTime() - offset);
  const offsetAfter = timeZoneOffsetMs(corrected, timeZone);
  if (offsetAfter === offset) return corrected;
  return new Date(guess.getTime() - offsetAfter);
}

export function minuteOfDayInZone(instant: Date, timeZone: string): number {
  const parts = zonedParts(instant, timeZone, {
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
  });
  return partValue(parts, "hour") * 60 + partValue(parts, "minute");
}

export function zonedDayRange(date: CivilDate, timeZone: string): { from: Date; to: Date } {
  return {
    from: zonedCivilTimeToUtc(date, 0, timeZone),
    to: zonedCivilTimeToUtc(addDays(date, 1), 0, timeZone),
  };
}

export function formatTimeInZone(instant: Date, timeZone: string, locale = "he-IL"): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  }).format(instant);
}

export function formatDayLabel(date: CivilDate, timeZone: string, locale = "he-IL"): string {
  const noon = zonedCivilTimeToUtc(date, 12 * 60, timeZone);
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(noon);
}
