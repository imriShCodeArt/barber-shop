import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';

import * as schema from './schema';

if (!process.env.DATABASE_URL && process.env.NODE_ENV !== 'test') {
  throw new Error(
    'DATABASE_URL is not set. Copy .env.example to .env, or set the variable on the host.',
  );
}

// The development server reloads this file on every change. Keeping the pool
// on globalThis stops each reload from opening new connections.
const globalForPool = globalThis as typeof globalThis & { __pool?: pg.Pool };

export const pool =
  globalForPool.__pool ??
  new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });

if (process.env.NODE_ENV !== 'production') {
  globalForPool.__pool = pool;
}

export const db = drizzle({ client: pool, schema });

export type Database = typeof db;
