import { Notice, StatusBadge } from '@clearweb/rails-ui';
import type { Metadata } from 'next';
import Link from 'next/link';

import { getMessages } from '@/app/_lib/i18n';
import { getLocale } from '@/app/_lib/locale';
import { Input } from '@/app/_components/ui/input';

import { grantAccess, revokeAccess } from '../actions';
import { StaffForm } from '../staff-form';
import { loadStaffSettings } from '../staff-session';
import {
  Field,
  StaffAccessDenied,
  StaffPageFrame,
  StaffSection,
  StaffSelect,
} from '../staff-ui';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const m = getMessages(locale);
  return { title: m.staff.access.pageTitle };
}

export default async function StaffAccessPage() {
  const [locale, config] = await Promise.all([
    getLocale(),
    loadStaffSettings(),
  ]);
  const m = getMessages(locale);
  const sm = m.staff;
  const ac = sm.access;

  if (!config) return <StaffAccessDenied m={sm} />;
  if (config.role !== 'owner') return <StaffAccessDenied ownerOnly m={sm} />;

  const { business, staff, access } = config;
  const staffNames = Object.fromEntries(
    staff.map((member) => [member.id, member.name]),
  );

  return (
    <StaffPageFrame
      title={ac.title}
      active="/staff/access"
      owner
      businessName={business?.name}
      m={sm}
    >
      <StaffSection title={ac.existingTitle} description={ac.existingDesc}>
        {access.length === 0 && (
          <p className="text-sm text-muted-foreground">{ac.noAccess}</p>
        )}
        <ul className="grid gap-3">
          {access.map((entry) => (
            <li
              key={entry.accountId}
              className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3"
            >
              <div>
                <p className="font-medium">
                  {staffNames[entry.staffMemberId] ?? 'Staff member'}{' '}
                  <StatusBadge
                    tone={entry.role === 'owner' ? 'success' : 'neutral'}
                  >
                    {entry.role === 'owner' ? ac.owner : ac.staffBadge}
                  </StatusBadge>
                  {entry.isCurrentAccount && ac.you}
                </p>
                <p className="text-xs break-all text-muted-foreground">
                  {ac.accountId} {entry.accountId}
                </p>
              </div>
              <details className="rounded-md border p-3">
                <summary className="cursor-pointer text-sm font-medium">
                  {ac.reviewRemoval}
                </summary>
                <div className="mt-3 grid max-w-sm gap-3">
                  <p className="text-sm text-muted-foreground">
                    {ac.revokeNote(
                      staffNames[entry.staffMemberId] ?? 'this staff member',
                    )}
                  </p>
                  <StaffForm
                    action={revokeAccess}
                    submitLabel={ac.revoke}
                    announceSuccess
                  >
                    <input
                      type="hidden"
                      name="accountId"
                      value={entry.accountId}
                    />
                  </StaffForm>
                </div>
              </details>
            </li>
          ))}
        </ul>
      </StaffSection>
      <StaffSection title={ac.grantTitle} description={ac.grantDesc}>
        <Notice tone="warning">
          <p>{ac.grantWarning}</p>
        </Notice>
        {staff.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {ac.noStaffPre}
            <Link
              href="/staff/settings"
              className="underline underline-offset-4"
            >
              {ac.noStaffLink}
            </Link>
            {ac.noStaffPost}
          </p>
        ) : (
          <StaffForm action={grantAccess} submitLabel={ac.grant} resetOnSuccess>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label={ac.accountIdLabel}>
                <Input name="accountId" maxLength={36} required />
              </Field>
              <Field label={ac.staffMemberLabel}>
                <StaffSelect name="staffMemberId" defaultValue="" required>
                  <option value="" disabled>
                    {ac.chooseStaff}
                  </option>
                  {staff.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.name}
                    </option>
                  ))}
                </StaffSelect>
              </Field>
              <Field label={ac.roleLabel}>
                <StaffSelect name="role" defaultValue="staff">
                  <option value="staff">{ac.staffRole}</option>
                  <option value="owner">{ac.ownerRole}</option>
                </StaffSelect>
              </Field>
            </div>
          </StaffForm>
        )}
      </StaffSection>
    </StaffPageFrame>
  );
}
