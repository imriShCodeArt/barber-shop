import { describe, expect, it } from 'vitest';

import { getMessages } from '@/app/_lib/i18n';
import { intlLocale, textDirection } from '@/app/_lib/locale';
import { formatDuration, formatPrice, formatTime } from '@/app/format';

describe('textDirection', () => {
  it('returns rtl for Hebrew', () => {
    expect(textDirection('he')).toBe('rtl');
  });

  it('returns ltr for English', () => {
    expect(textDirection('en')).toBe('ltr');
  });
});

describe('intlLocale', () => {
  it('returns he-IL for Hebrew', () => {
    expect(intlLocale('he')).toBe('he-IL');
  });

  it('returns en-GB for English', () => {
    expect(intlLocale('en')).toBe('en-GB');
  });
});

describe('getMessages catalog shape', () => {
  const locales = ['he', 'en'] as const;

  it.each(locales)('%s catalog has all required top-level keys', (locale) => {
    const m = getMessages(locale);
    expect(m).toHaveProperty('meta');
    expect(m).toHaveProperty('locale');
    expect(m).toHaveProperty('nav');
    expect(m).toHaveProperty('home');
    expect(m).toHaveProperty('auth');
    expect(m).toHaveProperty('booking');
    expect(m).toHaveProperty('bookingForm');
    expect(m).toHaveProperty('account');
    expect(m).toHaveProperty('manage');
    expect(m).toHaveProperty('staff');
    expect(m).toHaveProperty('errors');
    expect(m).toHaveProperty('format');
    expect(m).toHaveProperty('appointmentStatus');
  });

  it('Hebrew switchToLocale points to English', () => {
    const m = getMessages('he');
    expect(m.locale.switchToLocale).toBe('en');
  });

  it('English switchToLocale points to Hebrew', () => {
    const m = getMessages('en');
    expect(m.locale.switchToLocale).toBe('he');
  });

  it('Hebrew navigation labels are non-empty strings', () => {
    const m = getMessages('he');
    expect(typeof m.nav.home).toBe('string');
    expect(m.nav.home.length).toBeGreaterThan(0);
    expect(typeof m.nav.book).toBe('string');
    expect(m.nav.book.length).toBeGreaterThan(0);
  });

  it('Hebrew progress steps match the expected count', () => {
    const m = getMessages('he');
    expect(m.bookingForm.progress.steps).toHaveLength(4);
  });

  it('English progress steps match the expected count', () => {
    const m = getMessages('en');
    expect(m.bookingForm.progress.steps).toHaveLength(4);
  });
});

describe('formatDuration', () => {
  it('formats minutes-only in Hebrew by default', () => {
    const m = getMessages('he').format.duration;
    expect(formatDuration(30, m)).toBe('30 דק׳');
  });

  it('formats minutes-only in English', () => {
    const m = getMessages('en').format.duration;
    expect(formatDuration(30, m)).toBe('30 min');
  });

  it('formats hours-only in Hebrew', () => {
    const m = getMessages('he').format.duration;
    expect(formatDuration(60, m)).toBe('1 ש׳');
  });

  it('formats hours-only in English', () => {
    const m = getMessages('en').format.duration;
    expect(formatDuration(60, m)).toBe('1 h');
  });

  it('formats hours and minutes in Hebrew', () => {
    const m = getMessages('he').format.duration;
    expect(formatDuration(90, m)).toBe('1 ש׳ 30 דק׳');
  });

  it('formats hours and minutes in English', () => {
    const m = getMessages('en').format.duration;
    expect(formatDuration(90, m)).toBe('1 h 30 min');
  });

  it('uses Hebrew format when no messages are supplied', () => {
    // Should use Hebrew default
    const result = formatDuration(30);
    expect(result).toBe('30 דק׳');
  });
});

describe('formatPrice', () => {
  it('formats ILS prices in Hebrew locale', () => {
    const result = formatPrice(2500, 'ILS', 'he');
    // Should contain ₪ and 25.00 or similar
    expect(result).toContain('25');
  });

  it('formats GBP prices in English locale', () => {
    const result = formatPrice(2500, 'GBP', 'en');
    expect(result).toContain('25');
    expect(result).toContain('£');
  });
});

describe('formatTime', () => {
  const instant = '2026-01-15T09:30:00.000Z';
  const timeZone = 'UTC';

  it('formats time in Hebrew locale', () => {
    const result = formatTime(instant, timeZone, 'he');
    expect(result).toBe('09:30');
  });

  it('formats time in English locale', () => {
    const result = formatTime(instant, timeZone, 'en');
    expect(result).toBe('09:30');
  });
});
