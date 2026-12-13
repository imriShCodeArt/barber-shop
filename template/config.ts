/** The name of the cookie that holds the session token. */
export const SESSION_COOKIE = 'session';

/** How long a session lasts after sign-in. */
export const SESSION_DAYS = 30;

/** The name of the cookie that holds the user's preferred locale. */
export const LOCALE_COOKIE = 'locale';

/** Default locale — Hebrew, right-to-left. */
export const DEFAULT_LOCALE = 'he' as const;

/** All supported locales, in preference order. */
export const SUPPORTED_LOCALES = ['he', 'en'] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];
