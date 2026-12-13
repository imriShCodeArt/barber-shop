import path from 'node:path';

import { migrate as runMigrations } from 'drizzle-orm/node-postgres/migrator';

import type { BookingDatabase } from './database.js';

/**
 * Creates or updates the appointment tables. It is safe to run on every
 * deploy: migrations that were already applied are skipped.
 *
 * The record of applied migrations is kept apart from the app's own Drizzle
 * migrations, so the two never interfere.
 *
 * This function reads the SQL files that ship with the package, so it has its
 * own entry point, "@clearweb/rails-postgres/migrate". Call it from a script that
 * runs on Node.js, not from code that a bundler packs into the app.
 */
export async function migrate(db: BookingDatabase): Promise<void> {
  await runMigrations(db, {
    migrationsFolder: path.join(import.meta.dirname, '..', 'migrations'),
    migrationsTable: '__booking_migrations',
  });
}
