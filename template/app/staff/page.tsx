import {
  AccessDeniedError,
  BusinessNotSetUpError,
  InputParseError,
} from '@clearweb/rails';
import { StaffSchedule } from '@clearweb/rails-ui';
import type { Metadata } from 'next';
import Link from 'next/link';

import { getMessages } from '@/app/_lib/i18n';
import { getLocale } from '@/app/_lib/locale';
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

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const m = getMessages(locale);
  return { title: m.staff.schedule.pageTitle };
}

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
  const [locale, config, template] = await Promise.all([
    getLocale(),
    loadStaffSettings(),
    getInjection('IPresentationController').current(),
  ]);
  const m = getMessages(locale);
  const sm = m.staff;

  if (!config) return <StaffAccessDenied m={sm} />;

  const { business, role, staff, services } = config;
  if (!business) {
    return (
      <StaffPageFrame
        title={sm.schedule.pageTitle}
        active="/staff"
        owner={role === 'owner'}
        m={sm}
      >
        <StaffSection title={sm.schedule.setup.title}>
          <Button asChild className="self-start">
            <Link href="/staff/settings">{sm.schedule.setup.openSettings}</Link>
          </Button>
        </StaffSection>
      </StaffPageFrame>
    );
  }

  const query = await searchParams;
  const today = localDateTime(new Date(), business.timeZone).slice(0, 10);
  const bookable = staff.filter((member) => member.bookable);
  const staffMemberId =
    typeof query.staff === 'string'
      ? query.staff
      : template === 'solo-practice' &&
          bookable.length === 1 &&
          query.staff === undefined
        ? bookable[0]!.id
        : undefined;
  const landing =
    template === 'solo-practice'
      ? sm.layouts.solo
      : template === 'team-studio'
        ? sm.layouts.team
        : template === 'front-desk'
          ? sm.layouts.desk
          : undefined;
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
      filterError = `${error.message} ${sm.schedule.showTodayAll}.`;
      date = today;
      filter = '';
      schedule = await controller.listSchedule(token, { localDate: date });
    }
  } catch (error) {
    if (error instanceof UnauthenticatedError) redirect('/sign-in');
    if (error instanceof AccessDeniedError) return <StaffAccessDenied m={sm} />;
    if (error instanceof BusinessNotSetUpError) redirect('/staff/settings');
    throw error;
  }

  return (
    <StaffPageFrame
      title={sm.schedule.pageTitle}
      active="/staff"
      owner={role === 'owner'}
      businessName={business.name}
      m={sm}
    >
      {landing && (
        <StaffSection title={landing.title} description={landing.description}>
          <p>{sm.presentation.baselineReady}</p>
        </StaffSection>
      )}
      <StaffSection
        title={displayLocalDate(date, locale)}
        description={sm.schedule.allTimesIn(schedule.timeZone)}
      >
        <div className="staff-summary-grid" aria-label="Schedule summary">
          <div className="staff-summary-card">
            <span>{sm.schedule.appointments}</span>
            <strong>{schedule.appointments.length}</strong>
          </div>
          <div className="staff-summary-card">
            <span>{sm.schedule.showing}</span>
            <strong className="text-base">
              {filter
                ? (staff.find((member) => member.id === filter)?.name ??
                  sm.schedule.selectedStaff)
                : sm.schedule.allStaff}
            </strong>
          </div>
          <div className="staff-summary-card">
            <span>{sm.schedule.timezone}</span>
            <strong className="text-base">{schedule.timeZone}</strong>
          </div>
        </div>
        <StaffSchedule
          appointments={scheduleEntries(
            schedule.appointments,
            staff,
            schedule.timeZone,
            locale,
          )}
          messages={{
            dayLabel: sm.schedule.dayLabel,
            staffLabel: sm.schedule.staffLabel,
            allStaff: sm.schedule.allStaff,
            showSchedule: sm.schedule.showSchedule,
            empty: sm.schedule.empty,
            phone: sm.schedule.phone,
            email: sm.schedule.email,
          }}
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
                  {sm.schedule.prevDay}
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href={scheduleHref(today, filter)}>
                  {sm.schedule.today}
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href={scheduleHref(shiftLocalDate(date, 1), filter)}>
                  {sm.schedule.nextDay}
                </Link>
              </Button>
            </div>
          }
          summary={sm.schedule.count(schedule.appointments.length)}
          emptyAction={
            date !== today || filter ? (
              <Button asChild size="sm" variant="outline">
                <Link href={scheduleHref(today)}>
                  {sm.schedule.showTodayAll}
                </Link>
              </Button>
            ) : undefined
          }
        />
      </StaffSection>
      <StaffSection
        title={sm.walkIn.title}
        description={sm.walkIn.description(schedule.timeZone)}
      >
        <StaffBookingForm
          services={services}
          staff={staff}
          currency={business.currency}
          locale={locale}
        />
      </StaffSection>
    </StaffPageFrame>
  );
}
