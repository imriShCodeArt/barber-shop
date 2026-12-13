/** The business clock reading, suitable for a datetime-local input. */
export function localDateTime(
  instant: Date | string,
  timeZone: string,
): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instant));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((value) => value.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`;
}

export function displayDateTime(instant: string, timeZone: string): string {
  return localDateTime(instant, timeZone).replace('T', ' ');
}

export function displayInterval(
  startsAt: string,
  endsAt: string,
  timeZone: string,
) {
  const start = localDateTime(startsAt, timeZone);
  const end = localDateTime(endsAt, timeZone);
  return `${start.replace('T', ' ')} – ${start.slice(0, 10) === end.slice(0, 10) ? end.slice(11) : end.replace('T', ' ')}`;
}

export function clockTime(minutes: number) {
  const hour = String(Math.floor(minutes / 60)).padStart(2, '0');
  const minute = String(minutes % 60).padStart(2, '0');
  return `${hour}:${minute}`;
}

export function shiftLocalDate(localDate: string, days: number) {
  const date = new Date(`${localDate}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

import type { Locale } from '@/config';

const INTL_LOCALE: Record<Locale, string> = { he: 'he-IL', en: 'en-GB' };

export function displayLocalDate(localDate: string, locale: Locale = 'he') {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    timeZone: 'UTC',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(`${localDate}T12:00:00.000Z`));
}
