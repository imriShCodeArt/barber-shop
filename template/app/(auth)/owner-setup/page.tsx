import type { Metadata } from 'next';
import Link from 'next/link';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/app/_components/ui/card';

import { OwnerSetupForm } from './owner-setup-form';

export const metadata: Metadata = {
  title: 'Set your owner password',
  robots: { index: false },
};

export default function OwnerSetupPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center px-4 py-8">
      <Card>
        <CardHeader>
          <CardTitle>Set your owner password</CardTitle>
          <CardDescription>
            Choose a password for the owner account, then sign in.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <OwnerSetupForm />
          <p className="mt-4 text-center text-sm text-muted-foreground">
            Already set your password?{' '}
            <Link
              href="/sign-in"
              className="underline underline-offset-4 hover:text-foreground"
            >
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
