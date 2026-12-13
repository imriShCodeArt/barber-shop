import { en } from './en';
import { he } from './he';
import type { Locale } from '@/config';

export type { Messages } from './he';

const catalogs = { he, en } as const;

/** Returns the message catalog for the given locale. */
export function getMessages(locale: Locale) {
  return catalogs[locale];
}
