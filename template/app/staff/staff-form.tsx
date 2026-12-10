'use client';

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

const Notice = createContext<((message: string) => void) | null>(null);

/** Keeps confirmation visible if refreshing the page removes the edited row. */
export function StaffNotices({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('');
  return (
    <Notice.Provider value={setMessage}>
      <p role="status" className="text-sm text-success empty:hidden">
        {message}
      </p>
      {children}
    </Notice.Provider>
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
  const announce = useContext(Notice);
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
        <p role="status" className="mt-2 text-sm text-success">
          {result.message}
        </p>
      )}
      {result && !result.ok && (
        <div role="alert" className="mt-2 space-y-2 text-sm text-destructive">
          <p>{result.error}</p>
          {!!result.conflicts?.length && timeZone && (
            <ul className="list-disc space-y-1 pl-5">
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
        </div>
      )}
    </form>
  );
}
