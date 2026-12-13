import { AppShell } from '@clearweb/rails-ui';
import Link from 'next/link';
import type { ReactNode } from 'react';

type CustomerRoute = 'home' | 'booking' | 'account' | 'auth';

export function CustomerShell({
  businessName = 'Appointment booking',
  current,
  signedIn = false,
  children,
}: {
  businessName?: string;
  current?: CustomerRoute;
  signedIn?: boolean;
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
            Home
          </Link>
          <Link href={current === 'home' ? '#services' : '/#services'}>
            Services
          </Link>
          <Link
            href="/book"
            aria-current={current === 'booking' ? 'page' : undefined}
          >
            Book
          </Link>
          <Link
            href="/account"
            prefetch={false}
            aria-current={current === 'account' ? 'page' : undefined}
          >
            Appointments
          </Link>
        </>
      }
      utilities={
        <Link
          href={signedIn ? '/account' : '/sign-in'}
          prefetch={false}
          aria-current={current === 'auth' ? 'page' : undefined}
        >
          {signedIn ? 'Your account' : 'Sign in'}
        </Link>
      }
    >
      {children}
      <footer className="customer-footer">
        <div>
          <strong>{businessName}</strong>
          <p>Explore services and manage appointments online.</p>
        </div>
        <nav aria-label="Footer navigation">
          <Link href="/">Home</Link>
          <Link href="/#services">Services</Link>
          <Link href="/book">Book</Link>
          <Link href={signedIn ? '/account' : '/sign-in'}>
            {signedIn ? 'Appointments' : 'Sign in'}
          </Link>
        </nav>
      </footer>
    </AppShell>
  );
}

export function AuthShell({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <CustomerShell current="auth">
      <div className="auth-layout">
        <div className="auth-introduction">
          <p className="app-eyebrow">Your appointments, in one place</p>
          <h1>{title}</h1>
          <p>{description}</p>
          <ul>
            <li>Book as a guest or with an account.</li>
            <li>View and change upcoming appointments.</li>
            <li>Your account never claims old guest bookings automatically.</li>
          </ul>
        </div>
        <div>{children}</div>
      </div>
    </CustomerShell>
  );
}
