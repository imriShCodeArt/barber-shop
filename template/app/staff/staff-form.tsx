'use client';

import { Notice as UiNotice } from '@clearweb/rails-ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  createContext,
  startTransition,
  useActionState,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { Button } from '@/app/_components/ui/button';

import type { StaffAction, StaffActionResult } from './staff-action-result';
import { displayDateTime, localDateTime } from './staff-display';

const StaffNoticeContext = createContext<((message: string) => void) | null>(
  null,
);

/** Keeps confirmation visible if refreshing the page removes the edited row. */
export function StaffNotices({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('');
  return (
    <StaffNoticeContext.Provider value={setMessage}>
      {message && (
        <UiNotice tone="success" live="polite">
          <p>{message}</p>
        </UiNotice>
      )}
      {children}
    </StaffNoticeContext.Provider>
  );
}

export function StaffForm({
  action,
  children,
  submitLabel,
  resetOnSuccess = false,
  announceSuccess = false,
  timeZone,
  staffNames,
  initialRequestKey,
}: {
  action: StaffAction;
  children: ReactNode;
  submitLabel?: string;
  resetOnSuccess?: boolean;
  announceSuccess?: boolean;
  timeZone?: string;
  staffNames?: Record<string, string>;
  initialRequestKey?: string;
}) {
  const [result, dispatch, pending] = useActionState(action, undefined);
  const [requestKey] = useState(initialRequestKey);
  const formRef = useRef<HTMLFormElement>(null);
  const lastHandled = useRef<StaffActionResult | undefined>(undefined);
  const announce = useContext(StaffNoticeContext);
  const router = useRouter();

  useEffect(() => {
    if (!result?.ok || lastHandled.current === result) return;
    lastHandled.current = result;
    if (resetOnSuccess) formRef.current?.reset();
    if (announceSuccess) announce?.(result.message);
    router.refresh();
  }, [announce, announceSuccess, resetOnSuccess, result, router]);

  return (
    <form
      action={dispatch}
      ref={formRef}
      aria-busy={pending}
      onSubmit={(event) => {
        event.preventDefault();
        // The default form action resets fields even if a server action returns
        // a validation error. Keep edits until the save actually succeeds.
        const form = new FormData(
          event.currentTarget,
          event.nativeEvent.submitter,
        );
        startTransition(() => dispatch(form));
      }}
    >
      <fieldset disabled={pending} className="grid min-w-0 gap-4">
        {requestKey && (
          <input
            type="hidden"
            name="requestKey"
            value={result?.requestKey ?? requestKey}
          />
        )}
        {children}
        {submitLabel && (
          <Button type="submit" className="justify-self-start">
            {pending ? 'Saving…' : submitLabel}
          </Button>
        )}
      </fieldset>
      {result?.ok && !announceSuccess && (
        <div className="mt-3">
          <UiNotice tone="success" live="polite">
            <p>{result.message}</p>
          </UiNotice>
        </div>
      )}
      {result && !result.ok && (
        <div className="mt-3">
          <UiNotice tone="error" live="assertive" title="Changes not saved">
            <p>{result.error}</p>
            {!!result.conflicts?.length && timeZone && (
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {result.conflicts.map(({ id, startsAt, staffMemberId }) => (
                  <li key={id}>
                    <Link
                      className="underline underline-offset-4"
                      href={`/staff?date=${localDateTime(startsAt, timeZone).slice(0, 10)}#appointment-${id}`}
                    >
                      {displayDateTime(startsAt, timeZone)} ·{' '}
                      {staffNames?.[staffMemberId] ?? 'Staff appointment'}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </UiNotice>
        </div>
      )}
    </form>
  );
}
