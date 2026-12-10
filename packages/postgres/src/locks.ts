import { sql } from 'drizzle-orm';

import type { BookingDatabase } from './database.js';

// Advisory lock keys are database-wide. Use separate namespaces for the
// configuration gate and individual customer accounts.
const bookingConfiguration = 0x424f4f4b;
const customerAccounts = 0x43555354;

export async function lockBookingConfiguration(
  tx: BookingDatabase,
  exclusive: boolean,
): Promise<void> {
  const key = sql`${bookingConfiguration}::integer, 0`;
  await tx.execute(
    exclusive
      ? sql`select pg_advisory_xact_lock(${key})`
      : sql`select pg_advisory_xact_lock_shared(${key})`,
  );
}

export async function lockCustomerAccount(
  tx: BookingDatabase,
  accountId: string,
): Promise<void> {
  // Hash collisions may serialize unrelated accounts, but cannot mix their data.
  await tx.execute(
    sql`select pg_advisory_xact_lock(${customerAccounts}::integer, hashtext(${accountId}::text))`,
  );
}
