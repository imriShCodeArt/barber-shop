import {
  AppShell,
  EmptyState,
  FormField,
  PageHeader,
  Panel,
  SelectInput,
} from '@clearweb/rails-ui';
import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';

import { Button } from '@/app/_components/ui/button';

import { StaffNotices } from './staff-form';

type StaffRoute = '/staff' | '/staff/settings' | '/staff/access';

export function StaffPageFrame({
  title,
  active,
  owner,
  businessName,
  children,
}: {
  title: string;
  active?: StaffRoute;
  owner?: boolean;
  businessName?: string;
  children: ReactNode;
}) {
  return (
    <AppShell
      variant="staff"
      navigationLabel="Staff workspace"
      brand={
        <Link href="/staff">
          <span className="app-brand-mark" aria-hidden="true" />
          <span>{businessName ?? 'Staff workspace'}</span>
        </Link>
      }
      navigation={
        active ? (
          <>
            <StaffNavLink href="/staff" current={active}>
              Schedule
            </StaffNavLink>
            <StaffNavLink href="/staff/settings" current={active}>
              Settings
            </StaffNavLink>
            {owner && (
              <StaffNavLink href="/staff/access" current={active}>
                Access
              </StaffNavLink>
            )}
          </>
        ) : undefined
      }
      utilities={
        <>
          <Link href="/account">Account</Link>
          <Link href="/">Website</Link>
          <Link href="/book">Booking page</Link>
        </>
      }
    >
      <PageHeader
        eyebrow="Management workspace"
        title={title}
        description={
          active === '/staff'
            ? 'Run the day, create appointments and act on schedule changes.'
            : active === '/staff/settings'
              ? 'Keep services, the team and availability up to date.'
              : active === '/staff/access'
                ? 'Control who can sign in to the management workspace.'
                : undefined
        }
      />
      <StaffNotices>{children}</StaffNotices>
    </AppShell>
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
    <Link aria-current={href === current ? 'page' : undefined} href={href}>
      {children}
    </Link>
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
      <EmptyState
        title={ownerOnly ? 'Owner access required' : 'No staff access'}
        description={
          ownerOnly
            ? 'Only an owner can grant or revoke staff access.'
            : 'Ask the owner to grant access to this existing account. Signing up does not create staff access.'
        }
        action={
          <Button asChild variant="outline">
            <Link href="/account">Return to your account</Link>
          </Button>
        }
      />
    </StaffPageFrame>
  );
}

export function StaffSection({
  id,
  title,
  description,
  children,
}: {
  id?: string;
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div id={id} className="scroll-mt-24">
      <Panel title={title} description={description}>
        <div className="grid gap-4">{children}</div>
      </Panel>
    </div>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return <FormField label={label}>{children}</FormField>;
}

export function StaffSelect(props: ComponentProps<'select'>) {
  return <SelectInput {...props} />;
}
