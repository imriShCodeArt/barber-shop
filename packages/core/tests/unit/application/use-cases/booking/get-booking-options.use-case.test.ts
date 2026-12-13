import { describe, expect, it } from 'vitest';

import { BusinessNotSetUpError } from '../../../../../src/entities/errors/common.js';
import { ALEX_ID, business, createShop, HAIRCUT_ID } from '../../../support.js';

const SHAVE_ID = '3a4b5c6d-7e8f-4a1b-9c2d-3e4f5a6b7c8d';
const BLAKE_ID = '9c8b7a6d-5e4f-4321-8fed-cba987654321';

describe('getBookingOptionsUseCase', () => {
  it('lists each offered service with the staff members who perform it', async () => {
    const shop = createShop();

    const options = await shop.getBookingOptions();

    expect(options.business).toEqual(business);
    expect(options.services).toEqual([
      {
        id: HAIRCUT_ID,
        name: 'Haircut',
        priceMinor: 2000,
        durationMinutes: 30,
        offered: true,
        staffMembers: [{ id: ALEX_ID, name: 'Alex' }],
      },
    ]);
  });

  it('gives today and the last day of the booking window in the business time zone', async () => {
    const shop = createShop();

    const options = await shop.getBookingOptions();

    expect(options.firstDate).toBe('2027-03-01');
    expect(options.lastDate).toBe('2027-03-31');
  });

  it('counts the dates from the local day, not the day in UTC', async () => {
    const shop = createShop();
    shop.businessRepository.business = {
      ...business,
      timeZone: 'Pacific/Auckland',
      bookingWindowDays: 0,
    };
    // 23:30 on 1 March in UTC is already 2 March in Auckland.
    shop.clockService.current = new Date('2027-03-01T23:30:00Z');

    const options = await shop.getBookingOptions();

    expect(options.firstDate).toBe('2027-03-02');
    expect(options.lastDate).toBe('2027-03-02');
  });

  it('keeps a long booking window inside the supported calendar date range', async () => {
    const shop = createShop();
    shop.businessRepository.business = {
      ...business,
      bookingWindowDays: 2_147_483_647,
    };

    expect((await shop.getBookingOptions()).lastDate).toBe('9999-12-31');
  });

  it('leaves out services that nobody bookable performs', async () => {
    const shop = createShop();
    shop.servicesRepository.services.push(
      {
        id: SHAVE_ID,
        name: 'Shave',
        priceMinor: 1500,
        durationMinutes: 15,
        offered: true,
      },
      {
        id: crypto.randomUUID(),
        name: 'Withdrawn',
        priceMinor: 1000,
        durationMinutes: 15,
        offered: false,
      },
    );
    shop.staffMembersRepository.staffMembers.push({
      id: BLAKE_ID,
      name: 'Blake',
      active: true,
      bookable: false,
    });
    shop.staffMembersRepository.assignments.push({
      staffMemberId: BLAKE_ID,
      serviceId: SHAVE_ID,
    });

    const options = await shop.getBookingOptions();

    expect(options.services.map((service) => service.name)).toEqual([
      'Haircut',
    ]);
  });

  it('refuses when the business has not been set up', async () => {
    const shop = createShop();
    shop.businessRepository.business = undefined;

    await expect(shop.getBookingOptions()).rejects.toBeInstanceOf(
      BusinessNotSetUpError,
    );
  });
});
