'use client';

import { Notice } from '@clearweb/rails-ui';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect } from 'react';

import { Button } from '@/app/_components/ui/button';
import { Input } from '@/app/_components/ui/input';
import { Label } from '@/app/_components/ui/label';

import { claimGuestVisit, type ClaimFormState } from './actions';

type Copy = {
  label: string;
  submit: string;
  saving: string;
  saved: string;
};

export function ClaimVisitForm({ copy }: { copy: Copy }) {
  const [state, action, pending] = useActionState<
    ClaimFormState | undefined,
    FormData
  >(claimGuestVisit, undefined);
  const router = useRouter();

  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [router, state]);

  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="guest-link">{copy.label}</Label>
        <Input
          id="guest-link"
          name="link"
          type="text"
          autoComplete="off"
          spellCheck={false}
          required
        />
      </div>
      <Button type="submit" className="self-start" disabled={pending}>
        {pending ? copy.saving : copy.submit}
      </Button>
      {state?.ok ? (
        <Notice tone="success" live="polite">
          <p>{copy.saved}</p>
        </Notice>
      ) : null}
      {state && !state.ok ? (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
