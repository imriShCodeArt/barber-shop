'use client';

import { useRef, useState } from 'react';

import { Button } from '@/app/_components/ui/button';
import { Input } from '@/app/_components/ui/input';
import type { StaffSettingsView } from '@/src/interface-adapters/controllers/staff/staff.controller';

import { replaceHours } from '../actions';
import { clockTime } from '../staff-display';
import { StaffForm } from '../staff-form';
import { Field } from '../staff-ui';

const DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export function WeeklyHoursForm({
  member,
  timeZone,
  staffNames,
}: {
  member: StaffSettingsView['staff'][number];
  timeZone: string;
  staffNames: Record<string, string>;
}) {
  const [periods, setPeriods] = useState(() =>
    member.hours.map((period, index) => ({
      key: index,
      weekday: period.weekday,
      start: clockTime(period.startMinute),
      end: clockTime(period.endMinute),
    })),
  );
  const nextPeriod = useRef(member.hours.length);

  return (
    <StaffForm
      action={replaceHours}
      submitLabel="Save weekly hours"
      timeZone={timeZone}
      staffNames={staffNames}
      announceSuccess
    >
      <input type="hidden" name="staffMemberId" value={member.id} />
      <p className="text-sm text-muted-foreground">
        Use 24-hour time (HH:MM). Leave a gap between periods for a break, or
        leave the day empty if not working. Use 24:00 to end at midnight.
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        {DAYS.map((day, index) => {
          const weekday = index + 1;
          const dayPeriods = periods.filter(
            (period) => period.weekday === weekday,
          );
          return (
            <fieldset
              key={day}
              className="min-w-0 space-y-3 rounded-md border p-3"
            >
              <legend className="px-1 text-sm font-medium">{day}</legend>
              {dayPeriods.length === 0 && (
                <p className="text-sm text-muted-foreground">Not working</p>
              )}
              {dayPeriods.map((period, position) => (
                <div
                  key={period.key}
                  className="flex flex-wrap items-end gap-2"
                >
                  <Field label={`Start ${position + 1}`}>
                    <Input
                      className="w-24"
                      name={`start-${weekday}`}
                      defaultValue={period.start}
                      placeholder="09:00"
                      pattern="(?:[01][0-9]|2[0-3]):[0-5][0-9]"
                      required
                    />
                  </Field>
                  <Field label={`End ${position + 1}`}>
                    <Input
                      className="w-24"
                      name={`end-${weekday}`}
                      defaultValue={period.end}
                      placeholder="17:00"
                      pattern="(?:(?:[01][0-9]|2[0-3]):[0-5][0-9]|24:00)"
                      required
                    />
                  </Field>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label={`Remove ${day} period ${position + 1}`}
                    onClick={() =>
                      setPeriods((current) =>
                        current.filter((entry) => entry.key !== period.key),
                      )
                    }
                  >
                    Remove
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-label={`Add working period on ${day}`}
                onClick={() => {
                  const key = nextPeriod.current++;
                  setPeriods((current) => [
                    ...current,
                    { key, weekday, start: '', end: '' },
                  ]);
                }}
              >
                Add period
              </Button>
            </fieldset>
          );
        })}
      </div>
    </StaffForm>
  );
}
