import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

// This app's own tables. The appointment tables belong to the postgres package
// and live in the "booking" schema of the same database.

export const accounts = pgTable('accounts', {
  id: uuid('id').primaryKey(),
  email: text('email').notNull().unique('accounts_email_unique'),
  passwordHash: text('password_hash').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});

// Only the initial owner can have a pending password setup. Claiming it
// removes this row in the same transaction that sets the account's password.
export const ownerPasswordSetup = pgTable(
  'owner_password_setup',
  {
    id: integer('id').primaryKey().default(1),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (table) => [check('owner_password_setup_singleton', sql`${table.id} = 1`)],
);

export const sessions = pgTable(
  'sessions',
  {
    /** A hash of the token in the browser's cookie. */
    id: text('id').primaryKey(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (table) => [index('sessions_account_idx').on(table.accountId)],
);

// The owner's website layout. No row, or a null template, keeps the original
// pages so installations created before this choice continue to work.
// Example preview copy is not stored here.
export const presentation = pgTable(
  'presentation',
  {
    id: integer('id').primaryKey().default(1),
    template: text('template'),
    chooseOnNextSignIn: boolean('choose_on_next_sign_in')
      .notNull()
      .default(false),
  },
  (table) => [
    check('presentation_singleton', sql`${table.id} = 1`),
    check(
      'presentation_template_known',
      sql`${table.template} is null or ${table.template} in ('solo-practice', 'team-studio', 'front-desk')`,
    ),
  ],
);

export const signInAttempts = pgTable(
  'sign_in_attempts',
  {
    key: text('key').primaryKey(),
    count: integer('count').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (table) => [index('sign_in_attempts_expiry_idx').on(table.expiresAt)],
);
