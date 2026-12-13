import { Notice, Panel } from '@clearweb/rails-ui';
import type { Metadata } from 'next';
import Link from 'next/link';

import { AuthShell } from '@/app/_components/app-shell';

import { OwnerSetupForm } from './owner-setup-form';

export const metadata: Metadata = {
  title: 'Set your owner password',
  robots: { index: false },
};

export default function OwnerSetupPage() {
  return (
    <AuthShell
      title="Activate the owner account"
      description="This private setup link creates the first password. It can be used once and expires after 24 hours."
    >
      <Panel
        title="Set your owner password"
        description="After saving it, sign in and finish the business setup."
        tone="accent"
      >
        <div className="grid gap-5">
          <Notice tone="warning">
            <p>
              Keep this page private. If the link has expired, ask the operator
              to issue a new one.
            </p>
          </Notice>
          <OwnerSetupForm />
          <p className="text-center text-sm text-muted-foreground">
            Already set your password?{' '}
            <Link
              href="/sign-in"
              className="underline underline-offset-4 hover:text-foreground"
            >
              Sign in
            </Link>
          </p>
        </div>
      </Panel>
    </AuthShell>
  );
}
