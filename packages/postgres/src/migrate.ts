import { fileURLToPath } from 'node:url';

import { migrate as runMigrations } from 'drizzle-orm/node-postgres/migrator';

import type { BookingDatabase } from './database.js';

/**
 * Creates or updates the appointment tables. It is safe to run on every
 * deploy: migrations that were already applied are skipped.
 *
 * The record of applied migrations is kept apart from the app's own Drizzle
 * migrations, so the two never interfere.
 */
export async function migrate(db: BookingDatabase): Promise<void> {
  await runMigrations(db, {
    migrationsFolder: fileURLToPath(new URL('../migrations', import.meta.url)),
    migrationsTable: '__booking_migrations',
  });
}
