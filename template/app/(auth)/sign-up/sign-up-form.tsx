'use client';

import { Notice } from '@clearweb/rails-ui';
import { useActionState } from 'react';

import { signUp } from '@/app/(auth)/actions';
import { Button } from '@/app/_components/ui/button';
import { Input } from '@/app/_components/ui/input';
import { Label } from '@/app/_components/ui/label';

export function SignUpForm() {
  const [state, formAction, isPending] = useActionState(signUp, undefined);

  return (
    <form
      action={formAction}
      className="flex flex-col gap-4"
      aria-busy={isPending}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">Email</Label>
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
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
          aria-describedby="password-note"
          required
        />
        <p id="password-note" className="text-xs text-muted-foreground">
          At least 8 characters.
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="confirm-password">Repeat the password</Label>
        <Input
          id="confirm-password"
          name="confirm-password"
          type="password"
          autoComplete="new-password"
          required
        />
      </div>
      {state?.error && (
        <Notice tone="error" live="assertive">
          <p>{state.error}</p>
        </Notice>
      )}
      <Button type="submit" disabled={isPending} aria-busy={isPending}>
        {isPending ? 'Creating the account…' : 'Create account'}
      </Button>
    </form>
  );
}
