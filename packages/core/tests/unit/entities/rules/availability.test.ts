import { describe, expect, it } from 'vitest';

import {
  findStartProblem,
  fitsWorkingHours,
  intervalsOverlap,
  listFreeStarts,
  type StartCheckInput,
} from '../../../../src/entities/rules/availability.js';
import {
  localDayRange,
  parseLocalDate,
  zonedLocalToUtc,
} from '../../../../src/entities/rules/time.js';
import { NOW, weekdayHours } from '../../support.js';

const base: Omit<StartCheckInput, 'startsAt'> = {
  durationMinutes: 30,
  timeZone: 'Europe/London',
  slotIntervalMinutes: 15,
  bookingWindowDays: 30,
  hours: weekdayHours,
  busy: [],
  now: NOW,
};

const iso = (dates: Date[]) => dates.map((date) => date.toISOString());
const at = (value: string) => new Date(value);

describe('intervalsOverlap', () => {
  const tenToHalfPast = {
    startsAt: at('2027-03-01T10:00Z'),
    endsAt: at('2027-03-01T10:30Z'),
  };

  it('is true when each interval starts before the other ends', () => {
    const other = {
      startsAt: at('2027-03-01T10:15Z'),
      endsAt: at('2027-03-01T10:45Z'),
    };
    expect(intervalsOverlap(tenToHalfPast, other)).toBe(true);
  });

  it('is false when one ends at the moment the other starts', () => {
    const next = {
      startsAt: at('2027-03-01T10:30Z'),
      endsAt: at('2027-03-01T11:00Z'),
    };
    expect(intervalsOverlap(tenToHalfPast, next)).toBe(false);
    expect(intervalsOverlap(next, tenToHalfPast)).toBe(false);
  });
});

describe('listFreeStarts', () => {
  it('offers every grid time that fits inside working hours', () => {
    const starts = iso(listFreeStarts({ ...base, localDate: '2027-03-01' }));

    expect(starts).toHaveLength(26);
    expect(starts[0]).toBe('2027-03-01T09:00:00.000Z');
    // The last morning start ends at the lunch break, and the last of the day at closing.
    expect(starts).toContain('2027-03-01T11:30:00.000Z');
    expect(starts).not.toContain('2027-03-01T11:45:00.000Z');
    expect(starts.at(-1)).toBe('2027-03-01T16:30:00.000Z');
  });

  it('offers nothing on a day without working hours', () => {
    expect(listFreeStarts({ ...base, localDate: '2027-03-07' })).toEqual([]);
  });

  it('offers only times that are still in the future', () => {
    const starts = iso(
      listFreeStarts({
        ...base,
        localDate: '2027-03-01',
        now: at('2027-03-01T10:00Z'),
      }),
    );

    expect(starts[0]).toBe('2027-03-01T10:15:00.000Z');
  });

  it('leaves out times that overlap an appointment and keeps the ones that touch it', () => {
    const busy = [
      { startsAt: at('2027-03-01T10:00Z'), endsAt: at('2027-03-01T10:30Z') },
    ];
    const starts = iso(
      listFreeStarts({ ...base, localDate: '2027-03-01', busy }),
    );

    expect(starts).toContain('2027-03-01T09:30:00.000Z');
    expect(starts).not.toContain('2027-03-01T09:45:00.000Z');
    expect(starts).not.toContain('2027-03-01T10:00:00.000Z');
    expect(starts).not.toContain('2027-03-01T10:15:00.000Z');
    expect(starts).toContain('2027-03-01T10:30:00.000Z');
  });

  it('reads working hours in the business time zone', () => {
    const starts = iso(
      listFreeStarts({
        ...base,
        timeZone: 'America/New_York',
        localDate: '2027-03-01',
      }),
    );

    // 09:00 in New York is 14:00 UTC in winter.
    expect(starts[0]).toBe('2027-03-01T14:00:00.000Z');
  });

  describe('when the clocks change', () => {
    const nightShift = [{ weekday: 7, startMinute: 0, endMinute: 4 * 60 }];
    const sunday = { ...base, slotIntervalMinutes: 30, hours: nightShift };

    it('does not offer local times that the spring change skips', () => {
      // London moves from 01:00 straight to 02:00 on 28 March 2027.
      const starts = iso(
        listFreeStarts({
          ...sunday,
          localDate: '2027-03-28',
          now: at('2027-03-27T12:00Z'),
        }),
      );

      expect(starts).toEqual([
        '2027-03-28T00:00:00.000Z', // 00:00 local
        '2027-03-28T00:30:00.000Z', // 00:30 local
        '2027-03-28T01:00:00.000Z', // 02:00 local
        '2027-03-28T01:30:00.000Z', // 02:30 local
        '2027-03-28T02:00:00.000Z', // 03:00 local
        '2027-03-28T02:30:00.000Z', // 03:30 local
      ]);
    });

    it('does not offer local times that the autumn change repeats', () => {
      // London shows 01:00 to 02:00 twice on 31 October 2027.
      const starts = iso(
        listFreeStarts({
          ...sunday,
          localDate: '2027-10-31',
          now: at('2027-10-30T12:00Z'),
        }),
      );

      expect(starts).toEqual([
        '2027-10-30T23:00:00.000Z', // 00:00 local
        '2027-10-30T23:30:00.000Z', // 00:30 local
        '2027-10-31T02:00:00.000Z', // 02:00 local
        '2027-10-31T02:30:00.000Z', // 02:30 local
        '2027-10-31T03:00:00.000Z', // 03:00 local
        '2027-10-31T03:30:00.000Z', // 03:30 local
      ]);
    });
  });
});

describe('findStartProblem', () => {
  const check = (startsAt: string, overrides: Partial<StartCheckInput> = {}) =>
    findStartProblem({ ...base, ...overrides, startsAt: at(startsAt) });

  it('accepts a free time', () => {
    expect(check('2027-03-01T09:00Z')).toBeUndefined();
  });

  it('rejects a time that is not in the future', () => {
    expect(check('2027-03-01T08:00Z')).toBe('past');
    expect(check('2027-02-26T09:00Z')).toBe('past');
  });

  it('rejects a time that is off the slot grid', () => {
    expect(check('2027-03-01T09:10Z')).toBe('off_grid');
    expect(check('2027-03-01T09:00:30Z')).toBe('off_grid');
  });

  it('accepts the last day of the booking window and rejects the day after', () => {
    expect(check('2027-03-31T09:00Z')).toBeUndefined();
    expect(check('2027-04-01T09:00Z')).toBe('outside_window');
  });

  it('rejects a time that does not fit inside working hours', () => {
    expect(check('2027-03-01T08:45Z')).toBe('outside_hours');
    expect(check('2027-03-01T11:45Z')).toBe('outside_hours');
    expect(check('2027-03-01T12:00Z')).toBe('outside_hours');
    expect(check('2027-03-01T16:45Z')).toBe('outside_hours');
  });

  it('rejects a time that overlaps an appointment', () => {
    const busy = [
      { startsAt: at('2027-03-01T10:00Z'), endsAt: at('2027-03-01T10:30Z') },
    ];

    expect(check('2027-03-01T10:15Z', { busy })).toBe('taken');
    expect(check('2027-03-01T10:30Z', { busy })).toBeUndefined();
  });

  it('rejects a local time that the autumn clock change repeats', () => {
    const hours = [{ weekday: 7, startMinute: 0, endMinute: 4 * 60 }];
    const now = at('2027-10-30T12:00Z');

    // 00:30 UTC is the first 01:30 in London on 31 October 2027.
    expect(check('2027-10-31T00:30Z', { hours, now })).toBe(
      'repeated_local_time',
    );
  });
});

describe('working hours during a clock change', () => {
  it('checks time between the endpoints during a rollback', () => {
    // Both endpoints are inside 00:30–01:30 local, but before the clock rolls
    // back, this interval also includes the first 01:30–02:00.
    const interval = {
      startsAt: at('2027-10-30T23:45Z'),
      endsAt: at('2027-10-31T01:15Z'),
    };
    const day = {
      ...base,
      localDate: '2027-10-31',
      now: at('2027-10-30T12:00Z'),
    };
    const hours = [{ weekday: 7, startMinute: 30, endMinute: 90 }];
    expect(fitsWorkingHours({ interval, timeZone: day.timeZone, hours })).toBe(
      false,
    );
    expect(
      listFreeStarts({ ...day, hours, durationMinutes: 90 }),
    ).not.toContainEqual(interval.startsAt);
    expect(
      listFreeStarts({
        ...day,
        hours: [{ ...hours[0]!, endMinute: 120 }],
        durationMinutes: 90,
      }),
    ).toContainEqual(interval.startsAt);
  });

  it('rejects both readings of a time repeated by a two-hour rollback', () => {
    const timeZone = 'Antarctica/Troll';
    const date = parseLocalDate('2027-10-31');
    expect(zonedLocalToUtc(timeZone, date, 1, 15)).toBeUndefined();
    expect(zonedLocalToUtc(timeZone, date, 2, 45)).toBeUndefined();
    expect(zonedLocalToUtc(timeZone, date, 3, 0)).toEqual(
      at('2027-10-31T03:00Z'),
    );
  });

  it('finds local day boundaries when midnight is skipped or repeated', () => {
    expect(
      localDayRange(parseLocalDate('2027-03-14'), 'America/Havana'),
    ).toEqual({
      startsAt: at('2027-03-14T05:00Z'),
      endsAt: at('2027-03-15T04:00Z'),
    });
    expect(
      localDayRange(parseLocalDate('2027-11-07'), 'America/Havana'),
    ).toEqual({
      startsAt: at('2027-11-07T04:00Z'),
      endsAt: at('2027-11-08T05:00Z'),
    });
    expect(localDayRange(parseLocalDate('2011-12-30'), 'Pacific/Apia')).toEqual(
      {
        startsAt: at('2011-12-30T10:00Z'),
        endsAt: at('2011-12-30T10:00Z'),
      },
    );
  });
});
