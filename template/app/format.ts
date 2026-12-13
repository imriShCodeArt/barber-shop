import type { Messages } from '@/app/_lib/i18n';
import { he } from '@/app/_lib/i18n/he';
import type { Locale } from '@/config';

/** BCP-47 locale tag for Intl APIs, keyed by locale code. */
const INTL_LOCALE: Record<Locale, string> = {
  he: 'he-IL',
  en: 'en-GB',
};

/**
 * A price held in the currency's smallest unit (e.g. agorot / pence) formatted
 * as a localised currency string such as "₪25.00" or "£25.00".
 */
export function formatPrice(
  priceMinor: number,
  currency: string,
  locale: Locale = 'he',
): string {
  const tag = INTL_LOCALE[locale];
  const format = new Intl.NumberFormat(tag, { style: 'currency', currency });
  const digits = format.resolvedOptions().maximumFractionDigits ?? 2;
  return format.format(priceMinor / 10 ** digits);
}

/**
 * Human-readable duration from catalog messages, e.g. "30 דק׳" or "1 h 30 min".
 * When no messages are supplied the Hebrew (default) format is used.
 */
export function formatDuration(
  minutes: number,
  m: Messages['format']['duration'] = he.format.duration,
): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return m.minutes(rest);
  if (rest === 0) return m.hours(hours);
  return m.hoursMinutes(hours, rest);
}

/** The clock time of an instant in a time zone, e.g. "09:30". */
export function formatTime(
  instant: string,
  timeZone: string,
  locale: Locale = 'he',
): string {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(instant));
}

/** The calendar day of an instant in a time zone, e.g. "יום שני, 14 בדצמבר 2026". */
export function formatDay(
  instant: string,
  timeZone: string,
  locale: Locale = 'he',
): string {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(instant));
}
