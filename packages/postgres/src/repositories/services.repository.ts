import type {
  IServicesRepository,
  ITransaction,
  Service,
} from '@barber-shop/core';
import { asc, eq } from 'drizzle-orm';

import { executor, type BookingDatabase } from '../database.js';
import { services } from '../schema.js';

export class ServicesRepository implements IServicesRepository {
  constructor(private readonly db: BookingDatabase) {}

  async getService(
    id: string,
    tx?: ITransaction,
  ): Promise<Service | undefined> {
    const [row] = await executor(this.db, tx)
      .select()
      .from(services)
      .where(eq(services.id, id));
    return row;
  }

  listOfferedServices(tx?: ITransaction): Promise<Service[]> {
    return executor(this.db, tx)
      .select()
      .from(services)
      .where(eq(services.offered, true))
      .orderBy(asc(services.name));
  }
}
