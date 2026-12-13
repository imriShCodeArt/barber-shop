'use server';

import { cookies } from 'next/headers';

import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  SUPPORTED_LOCALES,
  type Locale,
} from '@/config';

/** Sets the locale cookie to the requested locale, if it is supported. */
export async function setLocale(requested: unknown): Promise<void> {
  const locale: Locale =
    typeof requested === 'string' &&
    (SUPPORTED_LOCALES as readonly string[]).includes(requested)
      ? (requested as Locale)
      : DEFAULT_LOCALE;

  (await cookies()).set(LOCALE_COOKIE, locale, {
    path: '/',
    // Keep the cookie for 1 year — a soft preference, not a security token.
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
    httpOnly: false, // Locale is not sensitive.
    secure: process.env.NODE_ENV === 'production',
  });
}
