import { Panel } from '@clearweb/rails-ui';
import type { Metadata } from 'next';
import Link from 'next/link';

import { SignInForm } from '@/app/(auth)/sign-in/sign-in-form';
import { AuthShell } from '@/app/_components/app-shell';

export const metadata: Metadata = { title: 'Sign in' };

export default function SignInPage() {
  return (
    <AuthShell
      title="Welcome back"
      description="Sign in to see upcoming appointments or open the staff workspace if an owner has granted you access."
    >
      <Panel
        title="Sign in"
        description="Enter the email and password for your account."
        tone="accent"
      >
        <div className="grid gap-5">
          <SignInForm />
          <p className="text-center text-sm text-muted-foreground">
            No account yet?{' '}
            <Link
              href="/sign-up"
              className="underline underline-offset-4 hover:text-foreground"
            >
              Create one
            </Link>
          </p>
          <Link
            href="/"
            className="text-center text-sm underline underline-offset-4 hover:text-foreground"
          >
            Continue as a guest
          </Link>
        </div>
      </Panel>
    </AuthShell>
  );
}
