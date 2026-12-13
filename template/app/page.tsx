import { BusinessNotSetUpError } from '@clearweb/rails';
import { EmptyState, Notice, PageHeader, Panel } from '@clearweb/rails-ui';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { connection } from 'next/server';

import { CustomerShell } from '@/app/_components/app-shell';
import { Button } from '@/app/_components/ui/button';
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
    <CustomerShell
      businessName={options?.businessName}
      current="booking"
      signedIn={Boolean(accountEmail)}
    >
      <PageHeader
        eyebrow="Online booking"
        title={options ? `Book with ${options.businessName}` : 'Online booking'}
        description={
          options
            ? 'Choose a service, a team member and a time that works for you. You can review everything before booking.'
            : 'This business has not finished setting up online appointments.'
        }
        actions={
          accountEmail ? (
            <Button asChild variant="outline">
              <Link href="/account">View your appointments</Link>
            </Button>
          ) : undefined
        }
      />

      {!options ? (
        <EmptyState
          title="Online booking is not ready yet"
          description="The business needs to finish setup before customers can choose an appointment."
          action={
            <Button asChild>
              <Link href="/sign-in">Staff sign in</Link>
            </Button>
          }
        />
      ) : options.services.length === 0 ? (
        <EmptyState
          title="Nothing is available to book online"
          description="Please check again later or contact the business directly."
          action={
            accountEmail ? (
              <Button asChild variant="outline">
                <Link href="/account">View your appointments</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="booking-layout">
          <Panel
            title="Choose your appointment"
            description={`Times are shown in ${options.timeZone}. Your choices stay visible until you confirm.`}
          >
            <BookingForm options={options} accountEmail={accountEmail} />
          </Panel>

          <aside className="booking-aside" aria-label="Booking information">
            <Panel title="Before you book" tone="muted">
              <ul className="booking-tips">
                <li>Prices and durations are confirmed when you book.</li>
                <li>You can change your choices before submitting.</li>
                <li>
                  {accountEmail
                    ? 'This appointment will appear in your account.'
                    : 'Guests receive a private management link after booking.'}
                </li>
              </ul>
            </Panel>
            <Notice title="Need to come back later?">
              {accountEmail ? (
                <p>
                  Your confirmed appointments are always available from{' '}
                  <Link
                    className="underline underline-offset-4"
                    href="/account"
                  >
                    your account
                  </Link>
                  .
                </p>
              ) : (
                <p>
                  You can book without an account, or{' '}
                  <Link
                    className="underline underline-offset-4"
                    href="/sign-up"
                  >
                    create one
                  </Link>{' '}
                  to keep future appointments together.
                </p>
              )}
            </Notice>
          </aside>
        </div>
      )}
    </CustomerShell>
  );
}
