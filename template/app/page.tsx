import { BusinessNotSetUpError } from '@barber-shop/core';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { connection } from 'next/server';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/app/_components/ui/card';
import { BookingForm } from '@/app/booking-form';
import { SESSION_COOKIE } from '@/config';
import { getInjection } from '@/di/container';
import { UnauthenticatedError } from '@/src/entities/errors/auth';
import type { BookingOptionsView } from '@/src/interface-adapters/controllers/booking/get-booking-options.controller';

async function loadBookingOptions(): Promise<BookingOptionsView | undefined> {
  try {
    const getBookingOptionsController = getInjection(
      'IGetBookingOptionsController',
    );
    return await getBookingOptionsController();
  } catch (error) {
    if (error instanceof BusinessNotSetUpError) {
      return undefined;
    }
    throw error;
  }
}

async function loadAccountEmail(): Promise<string | undefined> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) {
    return undefined;
  }
  try {
    return (await getInjection('IGetAccountController')(token)).email;
  } catch (error) {
    if (error instanceof UnauthenticatedError) {
      return undefined;
    }
    throw error;
  }
}

export default async function BookingPage() {
  // The services and dates change, so the page is built for each request.
  await connection();
  const [options, accountEmail] = await Promise.all([
    loadBookingOptions(),
    loadAccountEmail(),
  ]);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-8">
      <Card>
        <CardHeader>
          <CardTitle>
            {options ? options.businessName : 'Not set up yet'}
          </CardTitle>
          <CardDescription>
            {options
              ? 'Book an appointment in a few steps.'
              : 'This business is not taking online bookings yet.'}
          </CardDescription>
        </CardHeader>
        {options && (
          <CardContent>
            {options.services.length > 0 ? (
              <BookingForm options={options} accountEmail={accountEmail} />
            ) : (
              <p className="text-sm text-muted-foreground">
                There is nothing to book online at the moment.
              </p>
            )}
          </CardContent>
        )}
      </Card>
      <p className="text-center text-sm text-muted-foreground">
        <Link
          href={accountEmail ? '/account' : '/sign-in'}
          className="underline underline-offset-4 hover:text-foreground"
        >
          {accountEmail ? 'Your account' : 'Sign in'}
        </Link>
      </p>
    </main>
  );
}
