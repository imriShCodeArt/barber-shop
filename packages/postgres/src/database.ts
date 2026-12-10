import type { ITransaction } from '@barber-shop/core';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

/**
 * A Drizzle connection to the app's PostgreSQL database. The app creates it
 * and passes it to the repositories, so both share one connection pool.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- any Drizzle schema is accepted
export type BookingDatabase = NodePgDatabase<any>;

/** The connection to run a query on: the transaction in progress, or the pool. */
export function executor(
  db: BookingDatabase,
  tx?: ITransaction,
): BookingDatabase {
  return (tx as BookingDatabase | undefined) ?? db;
}

type PostgresError = { code?: unknown; constraint?: unknown; cause?: unknown };

/** Whether a failed query broke the named constraint. */
export function brokeConstraint(error: unknown, constraint: string): boolean {
  let current = error as PostgresError | undefined;
  for (let depth = 0; current && depth < 5; depth += 1) {
    if (typeof current.code === 'string' && current.constraint === constraint) {
      return true;
    }
    current = current.cause as PostgresError | undefined;
  }
  return false;
}
