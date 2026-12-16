import { PageHeader, Panel } from '@clearweb/rails-ui';
import type { Metadata } from 'next';

import { loadAccountEmail } from '@/app/_lib/customer-context';
import { getMessages } from '@/app/_lib/i18n';
import { getLocale } from '@/app/_lib/locale';
import { CustomerShell } from '@/app/_components/app-shell';

import { ManageAppointment } from './manage-appointment';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const m = getMessages(locale);
  return {
    title: m.manage.reschedule.title,
    referrer: 'no-referrer',
    robots: { index: false, follow: false },
  };
}

export default async function ManageAppointmentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [locale, { id }, email] = await Promise.all([
    getLocale(),
    params,
    loadAccountEmail(),
  ]);
  const m = getMessages(locale);

  return (
    <CustomerShell m={m}>
      <PageHeader
        eyebrow={m.booking.eyebrow}
        title={m.manage.reschedule.title}
        description={m.booking.description}
      />
      <div className="mx-auto w-full max-w-3xl">
        <Panel>
          <ManageAppointment
            id={id}
            locale={locale}
            signedIn={email !== undefined}
          />
        </Panel>
      </div>
    </CustomerShell>
  );
}
