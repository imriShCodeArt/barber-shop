const WEEKDAY_TO_ISO: Record<string, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};

export type LocalParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  weekday: number;
};

function partsFrom(date: Date, timeZone: string): LocalParts {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const bag: Record<string, string> = {};
  for (const part of fmt.formatToParts(date)) {
    if (part.type !== "literal") {
      bag[part.type] = part.value;
    }
  }
  const weekdayName = bag["weekday"] ?? "Mon";
  const weekday = WEEKDAY_TO_ISO[weekdayName];
  if (weekday === undefined) {
    throw new Error("invalid weekday");
  }
  let hour = Number(bag["hour"]);
  if (hour === 24) {
    hour = 0;
  }
  return {
    year: Number(bag["year"]),
    month: Number(bag["month"]),
    day: Number(bag["day"]),
    hour,
    minute: Number(bag["minute"]),
    weekday,
  };
}

export function zonedParts(date: Date, timeZone: string): LocalParts {
  return partsFrom(date, timeZone);
}

export function minutesSinceMidnight(parts: LocalParts): number {
  return parts.hour * 60 + parts.minute;
}

export function parseTimeToMinutes(value: string): number {
  const [hours, minutes] = value.split(":");
  return Number(hours) * 60 + Number(minutes);
}

export function formatMinutes(total: number): string {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function tzOffsetMs(date: Date, timeZone: string): number {
  const local = partsFrom(date, timeZone);
  const asUtc = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, 0);
  return asUtc - date.getTime();
}

function matchesLocal(parts: LocalParts, year: number, month: number, day: number, hour: number, minute: number): boolean {
  return parts.year === year && parts.month === month && parts.day === day && parts.hour === hour && parts.minute === minute;
}

export function zonedLocalToUtc(
  timeZone: string,
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
): Date {
  const asUtc = Date.UTC(year, month - 1, day, hour, minute, 0);
  let instant = new Date(asUtc);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    instant = new Date(asUtc - tzOffsetMs(instant, timeZone));
  }
  if (!matchesLocal(partsFrom(instant, timeZone), year, month, day, hour, minute)) {
    throw new Error("nonexistent or ambiguous local time");
  }
  const current = tzOffsetMs(instant, timeZone);
  for (const delta of [-3_600_000, 3_600_000]) {
    const offset = tzOffsetMs(new Date(instant.getTime() + delta), timeZone);
    if (offset === current) {
      continue;
    }
    const other = new Date(asUtc - offset);
    if (matchesLocal(partsFrom(other, timeZone), year, month, day, hour, minute) && other.getTime() !== instant.getTime()) {
      throw new Error("nonexistent or ambiguous local time");
    }
  }
  return instant;
}

export function tryZonedLocalToUtc(
  timeZone: string,
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
): Date | undefined {
  try {
    return zonedLocalToUtc(timeZone, year, month, day, hour, minute);
  } catch {
    return undefined;
  }
}

export function parseLocalDate(value: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    throw new Error("invalid local date");
  }
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

export function formatLocalDate(parts: Pick<LocalParts, "year" | "month" | "day">): string {
  return `${String(parts.year).padStart(4, "0")}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

export function addSeconds(date: Date, seconds: number): Date {
  return new Date(date.getTime() + seconds * 1000);
}

export function sameLocalDay(a: LocalParts, b: LocalParts): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

export function addLocalDays(date: { year: number; month: number; day: number }, days: number): {
  year: number;
  month: number;
  day: number;
} {
  const utc = new Date(Date.UTC(date.year, date.month - 1, date.day + days));
  return { year: utc.getUTCFullYear(), month: utc.getUTCMonth() + 1, day: utc.getUTCDate() };
}

export function localDateDiffDays(
  from: { year: number; month: number; day: number },
  to: { year: number; month: number; day: number },
): number {
  const a = Date.UTC(from.year, from.month - 1, from.day);
  const b = Date.UTC(to.year, to.month - 1, to.day);
  return Math.round((b - a) / 86_400_000);
}
