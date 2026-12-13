'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

import type { Messages } from '@/app/_lib/i18n';
import { setLocale } from '@/app/locale/actions';

/**
 * A button that switches between the two supported locales and refreshes the
 * page so the new locale takes effect immediately.
 */
export function LocaleSwitcher({ m }: { m: Messages['locale'] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      await setLocale(m.switchToLocale);
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending}
      aria-label={`${m.label}: ${m.switchTo}`}
      className="locale-switcher"
    >
      {m.switchTo}
    </button>
  );
}
