import { Panel } from '@clearweb/rails-ui';
import type { Metadata } from 'next';
import Link from 'next/link';

import { getMessages } from '@/app/_lib/i18n';
import { getLocale } from '@/app/_lib/locale';
import { SignUpForm } from '@/app/(auth)/sign-up/sign-up-form';
import { AuthShell } from '@/app/_components/app-shell';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const m = getMessages(locale);
  return { title: m.auth.signUp.pageTitle };
}

export default async function SignUpPage() {
  const locale = await getLocale();
  const m = getMessages(locale);
  const su = m.auth.signUp;
  const f = m.auth.fields;

  return (
    <AuthShell title={su.title} description={su.description} m={m}>
      <Panel
        title={su.panelTitle}
        description={su.panelDescription}
        tone="accent"
      >
        <div className="grid gap-5">
          <SignUpForm f={f} />
          <p className="text-center text-sm text-muted-foreground">
            {su.haveAccount}{' '}
            <Link
              href="/sign-in"
              className="underline underline-offset-4 hover:text-foreground"
            >
              {su.signIn}
            </Link>
          </p>
          <Link
            href="/book"
            className="text-center text-sm underline underline-offset-4 hover:text-foreground"
          >
            {su.bookAsGuest}
          </Link>
        </div>
      </Panel>
    </AuthShell>
  );
}
