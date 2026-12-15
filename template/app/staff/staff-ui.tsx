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

import type { Messages } from '@/app/_lib/i18n';
import { Button } from '@/app/_components/ui/button';

import { StaffNotices } from './staff-form';

type StaffRoute =
  '/staff' | '/staff/settings' | '/staff/appearance' | '/staff/access';

export function StaffPageFrame({
  title,
  active,
  owner,
  businessName,
  m,
  children,
}: {
  title: string;
  active?: StaffRoute;
  owner?: boolean;
  businessName?: string;
  m: Messages['staff'];
  children: ReactNode;
}) {
  return (
    <AppShell
      variant="staff"
      navigationLabel={m.navigationLabel}
      brand={
        <Link href="/staff">
          <span className="app-brand-mark" aria-hidden="true" />
          <span>{businessName ?? m.navigationLabel}</span>
        </Link>
      }
      navigation={
        active ? (
          <>
            <StaffNavLink href="/staff" current={active}>
              {m.nav.schedule}
            </StaffNavLink>
            <StaffNavLink href="/staff/settings" current={active}>
              {m.nav.settings}
            </StaffNavLink>
            {owner && (
              <StaffNavLink href="/staff/appearance" current={active}>
                {m.nav.layout}
              </StaffNavLink>
            )}
            {owner && (
              <StaffNavLink href="/staff/access" current={active}>
                {m.nav.access}
              </StaffNavLink>
            )}
          </>
        ) : undefined
      }
      utilities={
        <>
          <Link href="/account">{m.utilities.account}</Link>
          <Link href="/">{m.utilities.website}</Link>
          <Link href="/book">{m.utilities.bookingPage}</Link>
        </>
      }
    >
      <PageHeader
        eyebrow={m.management}
        title={title}
        description={
          active === '/staff'
            ? m.pageDescriptions.schedule
            : active === '/staff/settings'
              ? m.pageDescriptions.settings
              : active === '/staff/access'
                ? m.pageDescriptions.access
                : active === '/staff/appearance'
                  ? m.pageDescriptions.layout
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
  detail,
  m,
}: {
  ownerOnly?: boolean;
  detail?: { title: string; description: string };
  m: Messages['staff'];
}) {
  return (
    <StaffPageFrame
      title={m.denied.title}
      active={ownerOnly ? '/staff/access' : undefined}
      m={m}
    >
      <EmptyState
        title={
          detail?.title ??
          (ownerOnly ? m.denied.ownerOnly.title : m.denied.noAccess.title)
        }
        description={
          detail?.description ??
          (ownerOnly
            ? m.denied.ownerOnly.description
            : m.denied.noAccess.description)
        }
        action={
          <Button asChild variant="outline">
            <Link href="/account">{m.denied.return}</Link>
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
