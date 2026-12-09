import { ValidationError } from "../errors.js";
import {
  localDateDiffDays,
  minutesSinceMidnight,
  parseLocalDate,
  tryZonedLocalToUtc,
  zonedParts,
} from "../time.js";

export function assertOutcome(outcome: string): "completed" | "no_show" | "unserved" {
  if (outcome === "completed" || outcome === "no_show" || outcome === "unserved") {
    return outcome;
  }
  throw new ValidationError("unknown outcome");
}

export function assertUnservedReason(reason: string | undefined): string {
  const text = assertText(reason ?? "", "reason");
  if (text.toLowerCase().replace(/[\s_-]+/g, "") === "noshow") {
    throw new ValidationError("unserved requires a non-no-show reason");
  }
  return text;
}

export function assertText(value: string, label: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new ValidationError(`${label} is required`);
  }
  return trimmed;
}

export function assertLocalDate(localDate: string): { year: number; month: number; day: number } {
  try {
    return parseLocalDate(localDate);
  } catch {
    throw new ValidationError("invalid local date");
  }
}

export function weekdayOfLocalDate(timeZone: string, localDate: string): number {
  const date = assertLocalDate(localDate);
  for (let hour = 0; hour < 24; hour += 1) {
    const instant = tryZonedLocalToUtc(timeZone, date.year, date.month, date.day, hour, 0);
    if (!instant) {
      continue;
    }
    const parts = zonedParts(instant, timeZone);
    if (parts.year === date.year && parts.month === date.month && parts.day === date.day) {
      return parts.weekday;
    }
  }
  throw new ValidationError("invalid local date");
}

export function assertSlotAndHorizon(input: {
  start: Date;
  now: Date;
  timeZone: string;
  slotIntervalMinutes: number;
  bookingHorizonDays: number;
  timing?: "scheduled" | "unchanged" | "immediate";
}): void {
  const timing = input.timing ?? "scheduled";
  if (timing === "immediate") {
    if (input.start.getTime() !== input.now.getTime()) {
      throw new ValidationError("walk-in starts at the current time");
    }
    return;
  }
  if (!(input.now < input.start)) {
    throw new ValidationError(timing === "unchanged" ? "appointment has started" : "start must be in the future");
  }
  if (timing === "unchanged") {
    return;
  }
  const startParts = zonedParts(input.start, input.timeZone);
  if (minutesSinceMidnight(startParts) % input.slotIntervalMinutes !== 0) {
    throw new ValidationError("start is not on the slot grid");
  }
  const today = zonedParts(input.now, input.timeZone);
  const days = localDateDiffDays(
    { year: today.year, month: today.month, day: today.day },
    { year: startParts.year, month: startParts.month, day: startParts.day },
  );
  if (days < 0 || days > input.bookingHorizonDays) {
    throw new ValidationError("start is outside the booking horizon");
  }
}
