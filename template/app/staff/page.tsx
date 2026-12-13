import {
  AccessDeniedError,
  BusinessNotSetUpError,
  InputParseError,
} from '@clearweb/rails';
import { StaffSchedule } from '@clearweb/rails-ui';
import type { Metadata } from 'next';
import Link from 'next/link';

import { Button } from '@/app/_components/ui/button';
import { getInjection } from '@/di/container';
import { UnauthenticatedError } from '@/src/entities/errors/auth';
import { redirect } from 'next/navigation';

import { scheduleEntries, StaffBookingForm } from './schedule-forms';
import {
  displayLocalDate,
  localDateTime,
  shiftLocalDate,
} from './staff-display';
import { loadStaffSettings, staffSessionToken } from './staff-session';
import { StaffAccessDenied, StaffPageFrame, StaffSection } from './staff-ui';

export const metadata: Metadata = { title: 'Staff schedule' };

type Filters = { date?: string | string[]; staff?: string | string[] };

function scheduleHref(date: string, staffMemberId?: string) {
  const query = new URLSearchParams({ date });
  if (staffMemberId) query.set('staff', staffMemberId);
  return `/staff?${query}`;
}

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
      businessName={business.name}
    >
      <StaffSection
        title={displayLocalDate(date)}
        description={`All times are shown in ${schedule.timeZone}.`}
      >
        <div className="staff-summary-grid" aria-label="Schedule summary">
          <div className="staff-summary-card">
            <span>Appointments</span>
            <strong>{schedule.appointments.length}</strong>
          </div>
          <div className="staff-summary-card">
            <span>Showing</span>
            <strong className="text-base">
              {filter
                ? (staff.find((member) => member.id === filter)?.name ??
                  'Selected staff')
                : 'All staff'}
            </strong>
          </div>
          <div className="staff-summary-card">
            <span>Business time zone</span>
            <strong className="text-base">{schedule.timeZone}</strong>
          </div>
        </div>
        <StaffSchedule
          appointments={scheduleEntries(
            schedule.appointments,
            staff,
            schedule.timeZone,
          )}
          filters={{
            action: '/staff',
            date,
            staffMemberId: filter,
            staff: staff.map((member) => ({
              value: member.id,
              label: member.name,
            })),
            error: filterError,
          }}
          toolbar={
            <div className="staff-day-navigation">
              <Button asChild size="sm" variant="outline">
                <Link href={scheduleHref(shiftLocalDate(date, -1), filter)}>
                  Previous day
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href={scheduleHref(today, filter)}>Today</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href={scheduleHref(shiftLocalDate(date, 1), filter)}>
                  Next day
                </Link>
              </Button>
            </div>
          }
          summary={`${schedule.appointments.length} ${
            schedule.appointments.length === 1 ? 'appointment' : 'appointments'
          }`}
          emptyAction={
            date !== today || filter ? (
              <Button asChild size="sm" variant="outline">
                <Link href={scheduleHref(today)}>Show today for all staff</Link>
              </Button>
            ) : undefined
          }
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
