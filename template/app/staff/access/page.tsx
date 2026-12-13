import { Notice, StatusBadge } from '@clearweb/rails-ui';
import type { Metadata } from 'next';
import Link from 'next/link';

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

export const metadata: Metadata = { title: 'Staff access' };

export default async function StaffAccessPage() {
  const config = await loadStaffSettings();
  if (!config) return <StaffAccessDenied />;
  if (config.role !== 'owner') return <StaffAccessDenied ownerOnly />;

  const { business, staff, access } = config;
  const staffNames = Object.fromEntries(
    staff.map((member) => [member.id, member.name]),
  );

  return (
    <StaffPageFrame
      title="Staff access"
      active="/staff/access"
      owner
      businessName={business?.name}
    >
      <StaffSection
        title="Accounts with access"
        description="Owners can manage staff access as well as bookings and settings. The business must always have at least one owner."
      >
        {access.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No staff access is listed.
          </p>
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
                    {entry.role === 'owner' ? 'Owner' : 'Staff'}
                  </StatusBadge>
                  {entry.isCurrentAccount && ' (you)'}
                </p>
                <p className="text-xs break-all text-muted-foreground">
                  Account ID: {entry.accountId}
                </p>
              </div>
              <details className="rounded-md border p-3">
                <summary className="cursor-pointer text-sm font-medium">
                  Review removal
                </summary>
                <div className="mt-3 grid max-w-sm gap-3">
                  <p className="text-sm text-muted-foreground">
                    Remove management access for{' '}
                    {staffNames[entry.staffMemberId] ?? 'this staff member'}.
                    Their account remains available for customer appointments.
                  </p>
                  <StaffForm
                    action={revokeAccess}
                    submitLabel="Revoke access"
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
      <StaffSection
        title="Grant access to an existing account"
        description="Ask the person to sign up and share the account ID shown on their account page."
      >
        <Notice tone="warning">
          <p>
            Granting access lets this account manage all appointments and
            business settings. Owners can also manage staff access.
          </p>
        </Notice>
        {staff.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Add a staff member in{' '}
            <Link
              href="/staff/settings"
              className="underline underline-offset-4"
            >
              settings
            </Link>{' '}
            before granting access.
          </p>
        ) : (
          <StaffForm
            action={grantAccess}
            submitLabel="Grant access"
            resetOnSuccess
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Account ID">
                <Input name="accountId" maxLength={36} required />
              </Field>
              <Field label="Staff member">
                <StaffSelect name="staffMemberId" defaultValue="" required>
                  <option value="" disabled>
                    Choose a staff member
                  </option>
                  {staff.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.name}
                    </option>
                  ))}
                </StaffSelect>
              </Field>
              <Field label="Role">
                <StaffSelect name="role" defaultValue="staff">
                  <option value="staff">Staff</option>
                  <option value="owner">Owner</option>
                </StaffSelect>
              </Field>
            </div>
          </StaffForm>
        )}
      </StaffSection>
    </StaffPageFrame>
  );
}
