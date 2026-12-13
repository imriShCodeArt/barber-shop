import { cache } from 'react';

import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  SUPPORTED_LOCALES,
  type Locale,
} from '@/config';

export type { Locale };

/**
 * Returns the current locale, reading the locale cookie.
 * Wrapped in `cache()` so it executes at most once per request.
 */
export const getLocale = cache(async (): Promise<Locale> => {
  // `cookies()` is dynamic — import lazily so this module can be used in
  // Edge and Node runtimes alike.
  const { cookies } = await import('next/headers');
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (value && (SUPPORTED_LOCALES as readonly string[]).includes(value)) {
    return value as Locale;
  }
  return DEFAULT_LOCALE;
});

/** Returns the CSS writing direction for the given locale. */
export function textDirection(locale: Locale): 'rtl' | 'ltr' {
  return locale === 'he' ? 'rtl' : 'ltr';
}

/** Returns the BCP-47 locale tag used for `Intl` APIs. */
export function intlLocale(locale: Locale): string {
  return locale === 'he' ? 'he-IL' : 'en-GB';
}
