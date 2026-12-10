import type {
  Business,
  IBusinessRepository,
  ITransaction,
} from '@barber-shop/core';

import { executor, type BookingDatabase } from '../database.js';
import { business } from '../schema.js';

export class BusinessRepository implements IBusinessRepository {
  constructor(private readonly db: BookingDatabase) {}

  async getBusiness(tx?: ITransaction): Promise<Business | undefined> {
    const [row] = await executor(this.db, tx).select().from(business).limit(1);
    if (!row) {
      return undefined;
    }
    return {
      name: row.name,
      timeZone: row.timeZone,
      currency: row.currency,
      slotIntervalMinutes: row.slotIntervalMinutes,
      bookingWindowDays: row.bookingWindowDays,
    };
  }
}
