import type { Metadata } from 'next';
import Link from 'next/link';

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/app/_components/ui/card';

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
    <main className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-8">
      <Card>
        <CardHeader>
          <CardTitle>Manage appointment</CardTitle>
        </CardHeader>
        <CardContent>
          <ManageAppointment id={id} />
        </CardContent>
      </Card>
      <div className="flex flex-wrap justify-center gap-4 text-sm">
        <Link href="/" className="underline underline-offset-4">
          Book an appointment
        </Link>
        <Link
          href="/account"
          prefetch={false}
          className="underline underline-offset-4"
        >
          Your account
        </Link>
      </div>
    </main>
  );
}
