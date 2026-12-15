import type { Metadata } from 'next';
import Link from 'next/link';

import { getMessages } from '@/app/_lib/i18n';
import { getLocale } from '@/app/_lib/locale';
import { Button } from '@/app/_components/ui/button';
import { Input } from '@/app/_components/ui/input';
import { formatPrice } from '@/app/format';
import type { StaffSettingsView } from '@/src/interface-adapters/controllers/staff/staff.controller';

import {
  addBlock,
  removeBlock,
  saveBusiness,
  saveService,
  saveStaff,
} from '../actions';
import { displayInterval } from '../staff-display';
import { StaffForm } from '../staff-form';
import { loadStaffSettings } from '../staff-session';
import {
  Field,
  StaffAccessDenied,
  StaffPageFrame,
  StaffSection,
  StaffSelect,
} from '../staff-ui';
import { WeeklyHoursForm } from './weekly-hours-form';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const m = getMessages(locale);
  return { title: m.staff.settings.pageTitle };
}

export default async function StaffSettingsPage() {
  const [locale, config] = await Promise.all([
    getLocale(),
    loadStaffSettings(),
  ]);
  const m = getMessages(locale);
  const sm = m.staff;

  if (!config) return <StaffAccessDenied m={sm} />;

  const { business, role, services, staff, blocks } = config;
  const staffNames = Object.fromEntries(
    staff.map((member) => [member.id, member.name]),
  );

  return (
    <StaffPageFrame
      title={sm.settings.title}
      active="/staff/settings"
      owner={role === 'owner'}
      businessName={business?.name}
      m={sm}
    >
      <nav
        aria-label={sm.settings.title}
        className="flex flex-wrap gap-2 rounded-md border bg-card p-2"
      >
        {role === 'owner' && (
          <Button asChild size="sm" variant="ghost">
            <Link href="/staff/appearance">{sm.nav.layout}</Link>
          </Button>
        )}
        <Button asChild size="sm" variant="ghost">
          <Link href="#business">{sm.settings.sections.business}</Link>
        </Button>
        {business && (
          <>
            <Button asChild size="sm" variant="ghost">
              <Link href="#services">{sm.settings.sections.services}</Link>
            </Button>
            <Button asChild size="sm" variant="ghost">
              <Link href="#team">{sm.settings.sections.team}</Link>
            </Button>
            <Button asChild size="sm" variant="ghost">
              <Link href="#availability">
                {sm.settings.sections.availability}
              </Link>
            </Button>
          </>
        )}
      </nav>
      <StaffSection
        id="business"
        title={business ? sm.settings.sections.business : 'Set up the business'}
        description="The time zone and currency cannot change after the first appointment."
      >
        <BusinessForm business={business} />
      </StaffSection>

      {business && (
        <>
          <StaffSection
            id="services"
            title={sm.settings.sections.services}
            description="Prices and durations are kept on existing appointments when you edit a service."
          >
            {services.map((service) => (
              <details key={service.id} className="rounded-md border p-3">
                <summary className="cursor-pointer font-medium">
                  {service.name} ·{' '}
                  {formatPrice(service.priceMinor, business.currency, locale)} ·{' '}
                  {service.durationMinutes} min
                  {!service.offered && ' · Not offered'}
                </summary>
                <div className="mt-4">
                  <ServiceForm service={service} currency={business.currency} />
                </div>
              </details>
            ))}
            <div className="rounded-md border p-3">
              <h3 className="mb-3 font-semibold">Add a service</h3>
              <ServiceForm currency={business.currency} />
            </div>
          </StaffSection>

          <StaffSection
            id="team"
            title={sm.settings.sections.team}
            description={`Set assignments and working hours in ${business.timeZone}. Signing in and being bookable are separate.`}
          >
            {staff.map((member) => (
              <details key={member.id} className="rounded-md border p-3">
                <summary className="cursor-pointer font-medium">
                  {member.name}
                  {!member.active && ' · Inactive'}
                </summary>
                <div className="mt-4 space-y-5">
                  <StaffDetailsForm member={member} services={services} />
                  <div className="space-y-3 border-t pt-4">
                    <h3 className="font-semibold">Weekly hours and breaks</h3>
                    <WeeklyHoursForm
                      key={member.hours
                        .map(
                          ({ weekday, startMinute, endMinute }) =>
                            `${weekday}:${startMinute}-${endMinute}`,
                        )
                        .join(',')}
                      member={member}
                      timeZone={business.timeZone}
                      staffNames={staffNames}
                    />
                  </div>
                </div>
              </details>
            ))}
            <div className="rounded-md border p-3">
              <h3 className="mb-3 font-semibold">Add a staff member</h3>
              <StaffDetailsForm services={services} />
            </div>
          </StaffSection>

          <StaffSection
            id="availability"
            title={sm.settings.sections.availability}
            description={`Enter start and end times in ${business.timeZone}. Use a closure when the whole business is unavailable.`}
          >
            {blocks.length > 0 && (
              <ul className="grid gap-3">
                {blocks.map((block) => (
                  <li
                    key={block.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3"
                  >
                    <div className="text-sm">
                      <p className="font-medium">
                        {block.staffMemberId
                          ? `${staffNames[block.staffMemberId] ?? 'Staff member'} · Time off`
                          : 'Business closure'}
                      </p>
                      <p className="text-muted-foreground">
                        {displayInterval(
                          block.startsAt,
                          block.endsAt,
                          business.timeZone,
                        )}
                      </p>
                    </div>
                    <StaffForm
                      action={removeBlock}
                      submitLabel="Remove block"
                      announceSuccess
                    >
                      <input type="hidden" name="id" value={block.id} />
                    </StaffForm>
                  </li>
                ))}
              </ul>
            )}
            <StaffForm
              action={addBlock}
              submitLabel="Add time off or closure"
              timeZone={business.timeZone}
              staffNames={staffNames}
              resetOnSuccess
            >
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Who is unavailable?">
                  <StaffSelect name="staffMemberId">
                    <option value="">Entire business</option>
                    {staff.map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.name}
                      </option>
                    ))}
                  </StaffSelect>
                </Field>
                <Field label="Starts at">
                  <Input name="startsAt" type="datetime-local" required />
                </Field>
                <Field label="Ends at">
                  <Input name="endsAt" type="datetime-local" required />
                </Field>
              </div>
            </StaffForm>
          </StaffSection>
        </>
      )}
    </StaffPageFrame>
  );
}

function BusinessForm({
  business,
}: {
  business: StaffSettingsView['business'];
}) {
  return (
    <StaffForm
      action={saveBusiness}
      submitLabel={business ? 'Save business settings' : 'Set up business'}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Business name">
          <Input name="name" defaultValue={business?.name} required />
        </Field>
        <Field label="Time zone (IANA name)">
          <Input
            name="timeZone"
            defaultValue={business?.timeZone}
            placeholder="Europe/London"
            required
          />
        </Field>
        <Field label="Currency (three-letter code)">
          <Input
            name="currency"
            defaultValue={business?.currency}
            minLength={3}
            maxLength={3}
            placeholder="GBP"
            required
          />
        </Field>
        <Field label="Slot interval in minutes">
          <Input
            name="slotIntervalMinutes"
            type="number"
            min={1}
            step={1}
            defaultValue={business?.slotIntervalMinutes ?? 15}
            required
          />
        </Field>
        <Field label="Booking window in days">
          <Input
            name="bookingWindowDays"
            type="number"
            min={0}
            step={1}
            defaultValue={business?.bookingWindowDays ?? 30}
            required
          />
        </Field>
      </div>
    </StaffForm>
  );
}

function ServiceForm({
  currency,
  service,
}: {
  currency: string;
  service?: StaffSettingsView['services'][number];
}) {
  return (
    <StaffForm
      action={saveService}
      submitLabel={service ? 'Save service' : 'Add service'}
      resetOnSuccess={!service}
    >
      {service && <input type="hidden" name="id" value={service.id} />}
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Service name">
          <Input name="name" defaultValue={service?.name} required />
        </Field>
        <Field label={`Price in ${currency} minor units`}>
          <Input
            name="priceMinor"
            type="number"
            min={0}
            step={1}
            defaultValue={service?.priceMinor}
            required
          />
        </Field>
        <Field label="Duration in minutes">
          <Input
            name="durationMinutes"
            type="number"
            min={1}
            step={1}
            defaultValue={service?.durationMinutes}
            required
          />
        </Field>
      </div>
      <p className="text-sm text-muted-foreground">
        For example, enter 100 for {formatPrice(100, currency, 'en')}.
      </p>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="offered"
          defaultChecked={service?.offered ?? true}
        />{' '}
        Offered for booking
      </label>
    </StaffForm>
  );
}

function StaffDetailsForm({
  member,
  services,
}: {
  member?: StaffSettingsView['staff'][number];
  services: StaffSettingsView['services'];
}) {
  return (
    <StaffForm
      action={saveStaff}
      submitLabel={member ? 'Save staff details' : 'Add staff member'}
      resetOnSuccess={!member}
    >
      {member && <input type="hidden" name="id" value={member.id} />}
      <Field label="Staff name">
        <Input name="name" defaultValue={member?.name} required />
      </Field>
      <div className="flex flex-wrap gap-3">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="active"
            defaultChecked={member?.active ?? true}
          />{' '}
          Active
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="bookable"
            defaultChecked={member?.bookable ?? true}
          />{' '}
          Customers can book online
        </label>
      </div>
      <fieldset className="grid gap-2 rounded-md border p-3">
        <legend className="px-1 text-sm font-medium">
          Services this staff member performs
        </legend>
        {services.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Add a service before making an assignment.
          </p>
        )}
        {services.map((service) => (
          <label key={service.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="serviceId"
              value={service.id}
              defaultChecked={member?.serviceIds.includes(service.id)}
            />
            {service.name}
            {!service.offered && ' (not offered)'}
          </label>
        ))}
      </fieldset>
    </StaffForm>
  );
}
