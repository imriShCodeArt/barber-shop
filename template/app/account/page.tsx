import { BusinessNotSetUpError } from '@clearweb/rails';
import { ActionBar, EmptyState, PageHeader, Panel } from '@clearweb/rails-ui';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { signOut } from '@/app/(auth)/actions';
import { ClaimVisitForm } from '@/app/account/claim-visit';
import { getMessages } from '@/app/_lib/i18n';
import { getLocale } from '@/app/_lib/locale';
import { CustomerShell } from '@/app/_components/app-shell';
import { AppointmentDetails } from '@/app/_components/appointment-details';
import { Button } from '@/app/_components/ui/button';
import { SESSION_COOKIE, type Locale } from '@/config';
import { getInjection } from '@/di/container';
import { UnauthenticatedError } from '@/src/entities/errors/auth';
import type { CustomerAppointmentView } from '@/src/interface-adapters/controllers/booking/customer-appointments.controller';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const m = getMessages(locale);
  return {
    title: m.account.pageTitle,
    robots: { index: false, follow: false },
  };
}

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
  manageLabel,
  locale,
}: {
  appointments: CustomerAppointmentView[];
  timeZone: string;
  manageLabel: string;
  locale: Locale;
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
            locale={locale}
          />
          <Button asChild variant="outline" className="self-start">
            <Link href={`/manage/${appointment.id}`} prefetch={false}>
              {manageLabel}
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
  const [locale, business] = await Promise.all([getLocale(), loadBusiness()]);
  const m = getMessages(locale);
  const a = m.account;
  const timeZone = business?.timeZone ?? '';

  return (
    <CustomerShell
      businessName={business?.businessName}
      current="account"
      signedIn
      m={m}
    >
      <PageHeader
        eyebrow={a.eyebrow}
        title={a.title}
        description={a.description(account.email)}
        actions={
          <Button asChild>
            <Link href="/book">{a.book}</Link>
          </Button>
        }
      />
      <div className="account-grid">
        <div className="flex flex-col gap-6">
          <Panel title={a.claim.title} description={a.claim.description}>
            <ClaimVisitForm copy={a.claim} />
          </Panel>
          <Panel title={a.upcoming.title} description={a.upcoming.description}>
            {appointments.length && timeZone ? (
              <AppointmentList
                appointments={appointments}
                timeZone={timeZone}
                manageLabel={a.upcoming.manage}
                locale={locale}
              />
            ) : (
              <EmptyState
                title={a.upcoming.empty.title}
                description={a.upcoming.empty.description}
                action={
                  <Button asChild>
                    <Link href="/book">{a.upcoming.empty.find}</Link>
                  </Button>
                }
              />
            )}
          </Panel>
        </div>

        <aside className="booking-aside" aria-label={a.asideLabel}>
          <Panel title={a.details.title} tone="muted">
            <div className="grid gap-3 text-sm">
              <div>
                <p className="font-medium">{a.details.email}</p>
                <p className="break-all text-muted-foreground">
                  {account.email}
                </p>
              </div>
              <div>
                <p className="font-medium">{a.details.accountId}</p>
                <code
                  className="block break-all text-xs text-muted-foreground"
                  data-testid="account-id"
                >
                  {account.accountId}
                </code>
                <p className="mt-1 text-xs text-muted-foreground">
                  {a.details.accountIdNote}
                </p>
              </div>
            </div>
          </Panel>
          <ActionBar>
            <form action={signOut}>
              <Button type="submit" variant="outline">
                {a.signOut}
              </Button>
            </form>
            <Button asChild variant="ghost">
              <Link href="/staff">{a.staffArea}</Link>
            </Button>
          </ActionBar>
        </aside>
      </div>
    </CustomerShell>
  );
}
