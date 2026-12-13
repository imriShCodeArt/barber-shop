import { AppShell } from '@clearweb/rails-ui';
import Link from 'next/link';
import type { ReactNode } from 'react';

import type { Messages } from '@/app/_lib/i18n';
import { LocaleSwitcher } from './locale-switcher';

type CustomerRoute = 'home' | 'booking' | 'account' | 'auth';

export function CustomerShell({
  businessName = 'Appointment booking',
  current,
  signedIn = false,
  m,
  children,
}: {
  businessName?: string;
  current?: CustomerRoute;
  signedIn?: boolean;
  /** Message catalog for the current locale. */
  m: Pick<Messages, 'nav' | 'locale'>;
  children: ReactNode;
}) {
  return (
    <AppShell
      variant="customer"
      brand={
        <Link href="/">
          <span className="app-brand-mark" aria-hidden="true" />
          <span>{businessName}</span>
        </Link>
      }
      navigation={
        <>
          <Link href="/" aria-current={current === 'home' ? 'page' : undefined}>
            {m.nav.home}
          </Link>
          <Link href={current === 'home' ? '#services' : '/#services'}>
            {m.nav.services}
          </Link>
          <Link
            href="/book"
            aria-current={current === 'booking' ? 'page' : undefined}
          >
            {m.nav.book}
          </Link>
          <Link
            href="/account"
            prefetch={false}
            aria-current={current === 'account' ? 'page' : undefined}
          >
            {m.nav.appointments}
          </Link>
        </>
      }
      utilities={
        <>
          <Link
            href={signedIn ? '/account' : '/sign-in'}
            prefetch={false}
            aria-current={current === 'auth' ? 'page' : undefined}
          >
            {signedIn ? m.nav.yourAccount : m.nav.signIn}
          </Link>
          <LocaleSwitcher m={m.locale} />
        </>
      }
    >
      {children}
      <footer className="customer-footer">
        <div>
          <strong>{businessName}</strong>
          <p>{m.nav.footerTagline}</p>
        </div>
        <nav aria-label={m.nav.footerNavLabel}>
          <Link href="/">{m.nav.home}</Link>
          <Link href="/#services">{m.nav.services}</Link>
          <Link href="/book">{m.nav.book}</Link>
          <Link href={signedIn ? '/account' : '/sign-in'}>
            {signedIn ? m.nav.appointments : m.nav.signIn}
          </Link>
        </nav>
      </footer>
    </AppShell>
  );
}

export function AuthShell({
  title,
  description,
  m,
  children,
}: {
  title: string;
  description: string;
  m: Pick<Messages, 'nav' | 'locale' | 'auth'>;
  children: ReactNode;
}) {
  return (
    <CustomerShell current="auth" m={m}>
      <div className="auth-layout">
        <div className="auth-introduction">
          <p className="app-eyebrow">{m.auth.tagline}</p>
          <h1>{title}</h1>
          <p>{description}</p>
          <ul>
            {m.auth.benefits.map((benefit) => (
              <li key={benefit}>{benefit}</li>
            ))}
          </ul>
        </div>
        <div>{children}</div>
      </div>
    </CustomerShell>
  );
}
