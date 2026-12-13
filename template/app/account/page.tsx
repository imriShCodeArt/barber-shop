import { BusinessNotSetUpError } from '@clearweb/rails';
import { ActionBar, EmptyState, PageHeader, Panel } from '@clearweb/rails-ui';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { signOut } from '@/app/(auth)/actions';
import { CustomerShell } from '@/app/_components/app-shell';
import { AppointmentDetails } from '@/app/_components/appointment-details';
import { Button } from '@/app/_components/ui/button';
import { SESSION_COOKIE } from '@/config';
import { getInjection } from '@/di/container';
import { UnauthenticatedError } from '@/src/entities/errors/auth';
import type { CustomerAppointmentView } from '@/src/interface-adapters/controllers/booking/customer-appointments.controller';

export const metadata: Metadata = {
  title: 'Your account',
  robots: { index: false, follow: false },
};

async function loadAccount() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  try {
    return await getInjection('ICustomerAppointmentsController').listMine(
      token,
    );
  } catch (error) {
    if (error instanceof UnauthenticatedError) {
      return undefined;
    }
    throw error;
  }
}

async function loadBusiness() {
  try {
    return await getInjection('IGetBookingOptionsController')();
  } catch (error) {
    if (error instanceof BusinessNotSetUpError) return undefined;
    throw error;
  }
}

function AppointmentList({
  appointments,
  timeZone,
}: {
  appointments: CustomerAppointmentView[];
  timeZone: string;
}) {
  return (
    <ul className="flex flex-col gap-3">
      {appointments.map((appointment) => (
        <li
          key={appointment.id}
          className="flex flex-col gap-3 rounded-md border p-4"
        >
          <AppointmentDetails
            appointment={appointment}
            timeZone={timeZone}
            showStatus
          />
          <Button asChild variant="outline" className="self-start">
            <Link href={`/manage/${appointment.id}`} prefetch={false}>
              Manage appointment
            </Link>
          </Button>
        </li>
      ))}
    </ul>
  );
}

export default async function AccountPage() {
  const account = await loadAccount();
  if (!account) {
    redirect('/sign-in');
  }

  const { appointments } = account;
  const business = await loadBusiness();
  const timeZone = business?.timeZone ?? '';

  return (
    <CustomerShell
      businessName={business?.businessName}
      current="account"
      signedIn
    >
      <PageHeader
        eyebrow="Customer account"
        title="Your appointments"
        description={`Signed in as ${account.email}. Manage confirmed visits or start a new booking.`}
        actions={
          <Button asChild>
            <Link href="/book">Book an appointment</Link>
          </Button>
        }
      />
      <div className="account-grid">
        <Panel
          title="Upcoming appointments"
          description="Confirmed appointments appear here until their start time."
        >
          {appointments.length && timeZone ? (
            <AppointmentList appointments={appointments} timeZone={timeZone} />
          ) : (
            <EmptyState
              title="You have no upcoming appointments"
              description="When you book while signed in, the appointment will appear here automatically."
              action={
                <Button asChild>
                  <Link href="/book">Find an appointment</Link>
                </Button>
              }
            />
          )}
        </Panel>

        <aside className="booking-aside" aria-label="Account options">
          <Panel title="Account details" tone="muted">
            <div className="grid gap-3 text-sm">
              <div>
                <p className="font-medium">Email</p>
                <p className="break-all text-muted-foreground">
                  {account.email}
                </p>
              </div>
              <div>
                <p className="font-medium">Account ID</p>
                <code
                  className="block break-all text-xs text-muted-foreground"
                  data-testid="account-id"
                >
                  {account.accountId}
                </code>
                <p className="mt-1 text-xs text-muted-foreground">
                  Share this only with a business owner who is granting staff
                  access.
                </p>
              </div>
            </div>
          </Panel>
          <ActionBar>
            <form action={signOut}>
              <Button type="submit" variant="outline">
                Sign out
              </Button>
            </form>
            <Button asChild variant="ghost">
              <Link href="/staff">Staff area</Link>
            </Button>
          </ActionBar>
        </aside>
      </div>
    </CustomerShell>
  );
}
