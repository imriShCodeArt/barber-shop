import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';

import { Button } from '@/app/_components/ui/button';
import { Card } from '@/app/_components/ui/card';

import { StaffNotices } from './staff-form';

type StaffRoute = '/staff' | '/staff/settings' | '/staff/access';

export function StaffPageFrame({
  title,
  active,
  owner,
  children,
}: {
  title: string;
  active?: StaffRoute;
  owner?: boolean;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold">{title}</h1>
        <nav aria-label="Staff workspace" className="flex flex-wrap gap-2">
          {active && (
            <>
              <StaffNavLink href="/staff" current={active}>
                Schedule
              </StaffNavLink>
              <StaffNavLink href="/staff/settings" current={active}>
                Settings
              </StaffNavLink>
              {owner && (
                <StaffNavLink href="/staff/access" current={active}>
                  Staff access
                </StaffNavLink>
              )}
            </>
          )}
          <Button asChild size="sm" variant="ghost">
            <Link href="/account">My account</Link>
          </Button>
          <Button asChild size="sm" variant="ghost">
            <Link href="/">Customer booking</Link>
          </Button>
        </nav>
      </header>
      <StaffNotices>{children}</StaffNotices>
    </main>
  );
}

function StaffNavLink({
  href,
  current,
  children,
}: {
  href: StaffRoute;
  current: StaffRoute;
  children: ReactNode;
}) {
  return (
    <Button
      asChild
      size="sm"
      variant={href === current ? 'default' : 'outline'}
    >
      <Link aria-current={href === current ? 'page' : undefined} href={href}>
        {children}
      </Link>
    </Button>
  );
}

export function StaffAccessDenied({
  ownerOnly = false,
}: {
  ownerOnly?: boolean;
}) {
  return (
    <StaffPageFrame
      title="Staff area"
      active={ownerOnly ? '/staff/access' : undefined}
    >
      <Card className="p-5">
        <p>
          {ownerOnly
            ? 'Only an owner can grant or revoke staff access.'
            : 'This account does not have staff access. Ask the owner to grant access to your existing account.'}
        </p>
      </Card>
    </StaffPageFrame>
  );
}

export function StaffSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card>
      <section className="flex flex-col gap-4 p-5">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold">{title}</h2>
          {description && (
            <p className="text-sm text-muted-foreground">{description}</p>
          )}
        </div>
        {children}
      </section>
    </Card>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium">
      {label}
      {children}
    </label>
  );
}

export function StaffSelect(props: ComponentProps<'select'>) {
  return (
    <select
      className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
      {...props}
    />
  );
}
