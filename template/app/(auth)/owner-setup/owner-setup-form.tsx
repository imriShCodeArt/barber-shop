'use client';

import { Notice } from '@clearweb/rails-ui';
import {
  useActionState,
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react';

import { Button } from '@/app/_components/ui/button';
import { Input } from '@/app/_components/ui/input';
import { Label } from '@/app/_components/ui/label';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '@/src/interface-adapters/controllers/auth/password-policy';

import { setOwnerPassword } from './actions';

const subscribeToHydration = () => () => {};
const browserSnapshot = () => true;
const serverSnapshot = () => false;

export function OwnerSetupForm() {
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    browserSnapshot,
    serverSnapshot,
  );
  if (!hydrated) {
    return (
      <>
        <p role="status">Loading the owner setup form…</p>
        <noscript>Enable JavaScript to open the owner setup link.</noscript>
      </>
    );
  }
  return <OwnerSetupLink />;
}

function OwnerSetupLink() {
  // The fragment never reaches the server. Keep it in memory only, and
  // remove it from this history entry as soon as the form has it.
  const [token, setToken] = useState(() => window.location.hash.slice(1));
  useEffect(() => {
    function removeFragment() {
      window.history.replaceState(
        null,
        '',
        window.location.pathname + window.location.search,
      );
    }
    if (token && window.location.hash === `#${token}`) removeFragment();

    function readNewLink() {
      const fragment = window.location.hash.slice(1);
      if (!fragment) return;
      removeFragment();
      setToken(fragment);
    }
    window.addEventListener('hashchange', readNewLink);
    return () => window.removeEventListener('hashchange', readNewLink);
  }, [token]);

  if (!token) {
    return (
      <Notice tone="error" live="assertive">
        <p>Open the complete owner setup link from the operator.</p>
      </Notice>
    );
  }
  return <PasswordForm key={token} token={token} />;
}

function PasswordForm({ token }: { token: string }) {
  const [error, formAction, isPending] = useActionState(
    async (_previousError: string | undefined, formData: FormData) => {
      formData.set('token', token);
      return setOwnerPassword(formData);
    },
    undefined,
  );

  return (
    <form
      action={formAction}
      className="flex flex-col gap-4"
      aria-busy={isPending}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={PASSWORD_MIN_LENGTH}
          maxLength={PASSWORD_MAX_LENGTH}
          aria-describedby="password-note"
          required
        />
        <p id="password-note" className="text-xs text-muted-foreground">
          Use {PASSWORD_MIN_LENGTH} to {PASSWORD_MAX_LENGTH} characters.
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="confirm-password">Repeat the password</Label>
        <Input
          id="confirm-password"
          name="confirm-password"
          type="password"
          autoComplete="new-password"
          maxLength={PASSWORD_MAX_LENGTH}
          required
        />
      </div>
      {error && (
        <Notice tone="error" live="assertive">
          <p>{error}</p>
        </Notice>
      )}
      <Button type="submit" disabled={isPending} aria-busy={isPending}>
        {isPending ? 'Setting your password…' : 'Set password'}
      </Button>
    </form>
  );
}
