'use client';

import { Notice } from '@clearweb/rails-ui';
import { useActionState } from 'react';

import { getMessages } from '@/app/_lib/i18n';
import { signIn } from '@/app/(auth)/actions';
import { Button } from '@/app/_components/ui/button';
import { Input } from '@/app/_components/ui/input';
import { Label } from '@/app/_components/ui/label';
import type { Locale } from '@/config';

export function SignInForm({ locale }: { locale: Locale }) {
  const f = getMessages(locale).auth.fields;
  const [state, formAction, isPending] = useActionState(signIn, undefined);

  return (
    <form
      action={formAction}
      className="flex flex-col gap-4"
      aria-busy={isPending}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">{f.email}</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={state?.email}
          required
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">{f.password}</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </div>
      {state?.error && (
        <Notice tone="error" live="assertive">
          <p>{state.error}</p>
        </Notice>
      )}
      <Button type="submit" disabled={isPending} aria-busy={isPending}>
        {isPending ? f.signingIn : f.signIn}
      </Button>
    </form>
  );
}
