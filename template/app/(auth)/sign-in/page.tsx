import { Panel } from '@clearweb/rails-ui';
import type { Metadata } from 'next';
import Link from 'next/link';

import { getMessages } from '@/app/_lib/i18n';
import { getLocale } from '@/app/_lib/locale';
import { SignInForm } from '@/app/(auth)/sign-in/sign-in-form';
import { AuthShell } from '@/app/_components/app-shell';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const m = getMessages(locale);
  return { title: m.auth.signIn.pageTitle };
}

export default async function SignInPage() {
  const locale = await getLocale();
  const m = getMessages(locale);
  const si = m.auth.signIn;
  const f = m.auth.fields;

  return (
    <AuthShell title={si.title} description={si.description} m={m}>
      <Panel
        title={si.panelTitle}
        description={si.panelDescription}
        tone="accent"
      >
        <div className="grid gap-5">
          <SignInForm f={f} />
          <p className="text-center text-sm text-muted-foreground">
            {si.noAccount}{' '}
            <Link
              href="/sign-up"
              className="underline underline-offset-4 hover:text-foreground"
            >
              {si.createOne}
            </Link>
          </p>
          <Link
            href="/book"
            className="text-center text-sm underline underline-offset-4 hover:text-foreground"
          >
            {si.bookAsGuest}
          </Link>
        </div>
      </Panel>
    </AuthShell>
  );
}
