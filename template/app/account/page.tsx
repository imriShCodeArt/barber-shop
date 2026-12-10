import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { signOut } from '@/app/(auth)/actions';
import { Button } from '@/app/_components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/app/_components/ui/card';
import { SESSION_COOKIE } from '@/config';
import { getInjection } from '@/di/container';
import { UnauthenticatedError } from '@/src/entities/errors/auth';

export const metadata: Metadata = { title: 'Your account' };

async function loadAccount(): Promise<{ email: string } | undefined> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  try {
    const getAccountController = getInjection('IGetAccountController');
    return await getAccountController(token);
  } catch (error) {
    if (error instanceof UnauthenticatedError) {
      return undefined;
    }
    throw error;
  }
}

export default async function AccountPage() {
  const account = await loadAccount();
  if (!account) {
    redirect('/sign-in');
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center px-4 py-8">
      <Card>
        <CardHeader>
          <CardTitle>Your account</CardTitle>
          <CardDescription>Signed in as {account.email}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            This account is not linked to a staff member or to a customer yet,
            so there is nothing to manage here.
          </p>
          <div className="flex items-center gap-2">
            <form action={signOut}>
              <Button type="submit" variant="outline">
                Sign out
              </Button>
            </form>
            <Button asChild variant="ghost">
              <Link href="/">Book an appointment</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
