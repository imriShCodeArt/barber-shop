import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { signOut } from '@/app/(auth)/actions';
import { AppointmentDetails } from '@/app/_components/appointment-details';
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
  const timeZone = appointments.length
    ? (await getInjection('IGetBookingOptionsController')()).timeZone
    : '';

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col px-4 py-8">
      <Card>
        <CardHeader>
          <CardTitle>Your account</CardTitle>
          <CardDescription>Signed in as {account.email}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm break-all text-muted-foreground">
            Account ID:{' '}
            <code data-testid="account-id">{account.accountId}</code>
          </p>
          <section aria-labelledby="upcoming" className="flex flex-col gap-3">
            <h2 id="upcoming" className="text-lg font-semibold">
              Upcoming appointments
            </h2>
            {appointments.length ? (
              <AppointmentList
                appointments={appointments}
                timeZone={timeZone}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                You have no upcoming appointments.
              </p>
            )}
          </section>
          <div className="flex flex-wrap items-center gap-2">
            <form action={signOut}>
              <Button type="submit" variant="outline">
                Sign out
              </Button>
            </form>
            <Button asChild variant="ghost">
              <Link href="/">Book an appointment</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link href="/staff">Staff area</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
