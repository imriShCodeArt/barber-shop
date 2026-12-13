import {
  AccessDeniedError,
  BusinessNotSetUpError,
  InputParseError,
} from '@barber-shop/core';
import type { Metadata } from 'next';
import Link from 'next/link';

import { Button } from '@/app/_components/ui/button';
import { Input } from '@/app/_components/ui/input';
import { getInjection } from '@/di/container';
import { UnauthenticatedError } from '@/src/entities/errors/auth';
import { redirect } from 'next/navigation';

import { ScheduleAppointments, StaffBookingForm } from './schedule-forms';
import { localDateTime } from './staff-display';
import { loadStaffSettings, staffSessionToken } from './staff-session';
import {
  Field,
  StaffAccessDenied,
  StaffPageFrame,
  StaffSection,
  StaffSelect,
} from './staff-ui';

export const metadata: Metadata = { title: 'Staff schedule' };

type Filters = { date?: string | string[]; staff?: string | string[] };

export default async function StaffPage({
  searchParams,
}: {
  searchParams: Promise<Filters>;
}) {
  const config = await loadStaffSettings();
  if (!config) return <StaffAccessDenied />;

  const { business, role, staff, services } = config;
  if (!business) {
    return (
      <StaffPageFrame
        title="Staff schedule"
        active="/staff"
        owner={role === 'owner'}
      >
        <StaffSection title="Set up the business to start taking appointments">
          <Button asChild className="self-start">
            <Link href="/staff/settings">Open business settings</Link>
          </Button>
        </StaffSection>
      </StaffPageFrame>
    );
  }

  const query = await searchParams;
  const today = localDateTime(new Date(), business.timeZone).slice(0, 10);
  const staffMemberId = query.staff || undefined;
  const token = await staffSessionToken();
  const controller = getInjection('IStaffController');
  let date = typeof query.date === 'string' ? query.date : today;
  let filter = typeof staffMemberId === 'string' ? staffMemberId : '';
  let filterError: string | undefined;
  let schedule;
  try {
    try {
      if (
        staffMemberId &&
        !staff.some((member) => member.id === staffMemberId)
      ) {
        throw new InputParseError('Choose a staff member from the list.');
      }
      schedule = await controller.listSchedule(token, {
        localDate: query.date ?? today,
        staffMemberId,
      });
    } catch (error) {
      if (!(error instanceof InputParseError)) throw error;
      filterError = `${error.message} Showing today's schedule for all staff.`;
      date = today;
      filter = '';
      schedule = await controller.listSchedule(token, { localDate: date });
    }
  } catch (error) {
    if (error instanceof UnauthenticatedError) redirect('/sign-in');
    if (error instanceof AccessDeniedError) return <StaffAccessDenied />;
    if (error instanceof BusinessNotSetUpError) redirect('/staff/settings');
    throw error;
  }

  return (
    <StaffPageFrame
      title="Staff schedule"
      active="/staff"
      owner={role === 'owner'}
    >
      <StaffSection
        title={business.name}
        description={`All times are shown in ${schedule.timeZone}.`}
      >
        <form action="/staff" className="flex flex-wrap items-end gap-3">
          <Field label="Day">
            <Input type="date" name="date" defaultValue={date} required />
          </Field>
          <Field label="Staff member">
            <StaffSelect name="staff" defaultValue={filter}>
              <option value="">All staff</option>
              {staff.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
            </StaffSelect>
          </Field>
          <Button type="submit" variant="outline">
            Show schedule
          </Button>
        </form>
        {filterError && (
          <p role="alert" className="text-sm text-destructive">
            {filterError}
          </p>
        )}
        <ScheduleAppointments
          appointments={schedule.appointments}
          staff={staff}
          timeZone={schedule.timeZone}
        />
      </StaffSection>
      <StaffSection
        title="Book a phone or walk-in appointment"
        description={`Enter the start time in ${schedule.timeZone}. A phone number or email is required.`}
      >
        <StaffBookingForm
          services={services}
          staff={staff}
          currency={business.currency}
        />
      </StaffSection>
    </StaffPageFrame>
  );
}
