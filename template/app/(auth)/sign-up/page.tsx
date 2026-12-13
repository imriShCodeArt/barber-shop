import { Panel } from '@clearweb/rails-ui';
import type { Metadata } from 'next';
import Link from 'next/link';

import { SignUpForm } from '@/app/(auth)/sign-up/sign-up-form';
import { AuthShell } from '@/app/_components/app-shell';

export const metadata: Metadata = { title: 'Create an account' };

export default function SignUpPage() {
  return (
    <AuthShell
      title="Keep future appointments together"
      description="An account gives you one place to view and manage appointments you make while signed in."
    >
      <Panel
        title="Create an account"
        description="Use your email and choose a password with at least eight characters."
        tone="accent"
      >
        <div className="grid gap-5">
          <SignUpForm />
          <p className="text-center text-sm text-muted-foreground">
            Already have an account?{' '}
            <Link
              href="/sign-in"
              className="underline underline-offset-4 hover:text-foreground"
            >
              Sign in
            </Link>
          </p>
          <Link
            href="/book"
            className="text-center text-sm underline underline-offset-4 hover:text-foreground"
          >
            Book as a guest
          </Link>
        </div>
      </Panel>
    </AuthShell>
  );
}
