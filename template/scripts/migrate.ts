// Brings the database up to date. It runs before every build, so a deploy
// applies new migrations before the new version starts. Running it again
// changes nothing.
import { migrate as migrateBooking } from '@clearweb/rails-postgres/migrate';
import { migrate as migrateApp } from 'drizzle-orm/node-postgres/migrator';

import { db, pool } from '@/drizzle';

try {
  // The appointment tables, from the postgres package.
  await migrateBooking(db);
  // This app's own tables.
  await migrateApp(db, { migrationsFolder: 'drizzle/migrations' });
  console.log('The database is up to date.');
} finally {
  await pool.end();
}
