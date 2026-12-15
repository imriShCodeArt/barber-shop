import { EmptyState, Notice, PageHeader, Panel } from '@clearweb/rails-ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';

import { getMessages } from '@/app/_lib/i18n';
import { getLocale } from '@/app/_lib/locale';
import { CustomerShell } from '@/app/_components/app-shell';
import { Button } from '@/app/_components/ui/button';
import {
  loadAccountEmail,
  loadBookingOptions,
} from '@/app/_lib/customer-context';
import { BookingForm } from '@/app/booking-form';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const m = getMessages(locale);
  return { title: m.booking.pageTitle };
}

export default async function BookingPage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string; provider?: string }>;
}) {
  await connection();
  const [locale, options, accountEmail, query] = await Promise.all([
    getLocale(),
    loadBookingOptions(),
    loadAccountEmail(),
    searchParams,
  ]);
  const m = getMessages(locale);

  const initialStaffId =
    query.provider &&
    options?.services.some((service) =>
      service.staffMembers.some((member) => member.id === query.provider),
    )
      ? query.provider
      : undefined;
  const initialServiceId = options?.services.some(
    (service) =>
      service.id === query.service &&
      (!initialStaffId ||
        service.staffMembers.some((member) => member.id === initialStaffId)),
  )
    ? query.service
    : undefined;

  return (
    <CustomerShell
      businessName={options?.businessName}
      current="booking"
      signedIn={Boolean(accountEmail)}
      m={m}
    >
      <PageHeader
        eyebrow={m.booking.eyebrow}
        title={
          options
            ? m.booking.titleWith(options.businessName)
            : m.booking.titleFallback
        }
        description={
          options ? m.booking.description : m.booking.notReadyDescription
        }
        actions={
          accountEmail ? (
            <Button asChild variant="outline">
              <Link href="/account">{m.booking.viewAppointments}</Link>
            </Button>
          ) : undefined
        }
      />

      {!options ? (
        <EmptyState
          title={m.booking.notReady.title}
          description={m.booking.notReady.description}
          action={
            <Button asChild>
              <Link href="/sign-in">{m.booking.notReady.staffSignIn}</Link>
            </Button>
          }
        />
      ) : options.services.length === 0 ? (
        <EmptyState
          title={m.booking.noServices.title}
          description={m.booking.noServices.description}
          action={
            accountEmail ? (
              <Button asChild variant="outline">
                <Link href="/account">
                  {m.booking.noServices.viewAppointments}
                </Link>
              </Button>
            ) : (
              <Button asChild variant="outline">
                <Link href="/">{m.booking.noServices.returnHome}</Link>
              </Button>
            )
          }
        />
      ) : (
        <div className="booking-layout">
          <Panel
            title={m.booking.panel.title}
            description={m.booking.panel.descriptionTimezone(options.timeZone)}
          >
            <BookingForm
              options={options}
              accountEmail={accountEmail}
              initialServiceId={initialServiceId}
              initialStaffId={initialStaffId}
              entry={initialStaffId ? 'provider' : 'service'}
              locale={locale}
            />
          </Panel>

          <aside
            className="booking-aside"
            aria-label={m.booking.aside.beforeTitle}
          >
            <Panel title={m.booking.aside.beforeTitle} tone="muted">
              <ul className="booking-tips">
                <li>{m.booking.aside.tip1}</li>
                <li>{m.booking.aside.tip2}</li>
                <li>
                  {accountEmail
                    ? m.booking.aside.tipAccount
                    : m.booking.aside.tipGuest}
                </li>
              </ul>
            </Panel>
            <Notice title={m.booking.aside.comeBackTitle}>
              {accountEmail ? (
                <p>
                  {m.booking.aside.comeBackAccountPre}{' '}
                  <Link
                    className="underline underline-offset-4"
                    href="/account"
                  >
                    {m.booking.aside.comeBackAccountLink}
                  </Link>
                  {m.booking.aside.comeBackAccountPost}
                </p>
              ) : (
                <p>
                  {m.booking.aside.comeBackGuestPre}
                  <Link
                    className="underline underline-offset-4"
                    href="/sign-up"
                  >
                    {m.booking.aside.comeBackGuestLink}
                  </Link>
                  {m.booking.aside.comeBackGuestPost}
                </p>
              )}
            </Notice>
          </aside>
        </div>
      )}
    </CustomerShell>
  );
}
