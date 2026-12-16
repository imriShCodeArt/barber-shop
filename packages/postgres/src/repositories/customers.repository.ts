import type {
  Customer,
  ICustomersRepository,
  ITransaction,
} from '@clearweb/rails';
import { eq } from 'drizzle-orm';

import { executor, type BookingDatabase } from '../database.js';
import { customers } from '../schema.js';

export class CustomersRepository implements ICustomersRepository {
  constructor(private readonly db: BookingDatabase) {}

  async createCustomer(
    customer: Customer,
    tx?: ITransaction,
  ): Promise<Customer> {
    await executor(this.db, tx).insert(customers).values(customer);
    return customer;
  }

  async deleteCustomer(id: string, tx?: ITransaction): Promise<void> {
    await executor(this.db, tx).delete(customers).where(eq(customers.id, id));
  }
}
