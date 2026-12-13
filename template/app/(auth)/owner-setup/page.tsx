import { Notice, Panel } from '@clearweb/rails-ui';
import type { Metadata } from 'next';
import Link from 'next/link';

import { getMessages } from '@/app/_lib/i18n';
import { getLocale } from '@/app/_lib/locale';
import { AuthShell } from '@/app/_components/app-shell';

import { OwnerSetupForm } from './owner-setup-form';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const m = getMessages(locale);
  return {
    title: m.auth.ownerSetup.pageTitle,
    robots: { index: false },
  };
}

export default async function OwnerSetupPage() {
  const locale = await getLocale();
  const m = getMessages(locale);
  const os = m.auth.ownerSetup;
  const f = m.auth.fields;

  return (
    <AuthShell title={os.title} description={os.description} m={m}>
      <Panel title={os.title} description={os.description} tone="accent">
        <div className="grid gap-5">
          <Notice tone="warning">
            <p>{f.ownerSetupPrivateWarning}</p>
          </Notice>
          <OwnerSetupForm locale={locale} />
          <p className="text-center text-sm text-muted-foreground">
            {f.ownerSetupAlreadySet}{' '}
            <Link
              href="/sign-in"
              className="underline underline-offset-4 hover:text-foreground"
            >
              {f.signInLink}
            </Link>
          </p>
        </div>
      </Panel>
    </AuthShell>
  );
}
