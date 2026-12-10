import { describe, expect, it } from 'vitest';

import { NotBookableError } from '../../../../../src/entities/errors/booking.js';
import { InputParseError } from '../../../../../src/entities/errors/common.js';
import {
  ALEX_ID,
  bookingAt,
  createShop,
  HAIRCUT_ID,
} from '../../../support.js';

const monday = {
  serviceId: HAIRCUT_ID,
  staffMemberId: ALEX_ID,
  date: '2027-03-01',
};

describe('getAvailableTimesUseCase', () => {
  it('lists the free start times of the day in order', async () => {
    const shop = createShop();

    const times = await shop.getAvailableTimes(monday);

    expect(times).toHaveLength(26);
    expect(times[0]).toEqual(new Date('2027-03-01T09:00Z'));
    expect(times.at(-1)).toEqual(new Date('2027-03-01T16:30Z'));
  });

  it('leaves out times that a booked appointment has taken', async () => {
    const shop = createShop();
    await shop.bookAppointment(bookingAt('2027-03-01T10:00Z'));

    const times = await shop.getAvailableTimes(monday);

    expect(times).not.toContainEqual(new Date('2027-03-01T10:00Z'));
    expect(times).toContainEqual(new Date('2027-03-01T10:30Z'));
    expect(times).toHaveLength(23);
  });

  it('offers every listed time for booking', async () => {
    const shop = createShop();
    await shop.bookAppointment(bookingAt('2027-03-01T10:00Z'));

    for (const startsAt of await shop.getAvailableTimes(monday)) {
      const check = createShop();
      check.appointmentsRepository.appointments = [
        ...shop.appointmentsRepository.appointments,
      ];
      await expect(
        check.bookAppointment(bookingAt(startsAt.toISOString())),
      ).resolves.toBeDefined();
    }
  });

  it('refuses when the staff member does not perform the service', async () => {
    const shop = createShop();
    shop.staffMembersRepository.assignments = [];

    await expect(shop.getAvailableTimes(monday)).rejects.toBeInstanceOf(
      NotBookableError,
    );
  });

  it('refuses malformed input', async () => {
    const shop = createShop();

    await expect(
      shop.getAvailableTimes({ ...monday, date: '01/03/2027' }),
    ).rejects.toBeInstanceOf(InputParseError);
    await expect(
      shop.getAvailableTimes({ ...monday, staffMemberId: 'x' }),
    ).rejects.toBeInstanceOf(InputParseError);
  });
});
