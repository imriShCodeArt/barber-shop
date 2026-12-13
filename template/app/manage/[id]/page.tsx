import { PageHeader, Panel } from '@clearweb/rails-ui';
import type { Metadata } from 'next';

import { CustomerShell } from '@/app/_components/app-shell';

import { ManageAppointment } from './manage-appointment';

export const metadata: Metadata = {
  title: 'Manage appointment',
  referrer: 'no-referrer',
  robots: { index: false, follow: false },
};

export default async function ManageAppointmentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <CustomerShell>
      <PageHeader
        eyebrow="Appointment self-service"
        title="Manage appointment"
        description="Review the confirmed details, choose another available time or cancel the appointment."
      />
      <div className="mx-auto w-full max-w-3xl">
        <Panel>
          <ManageAppointment id={id} />
        </Panel>
      </div>
    </CustomerShell>
  );
}
