import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgSchema,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

/**
 * The appointment tables live in their own PostgreSQL schema, apart from the
 * tables of the app that uses this package.
 *
 * After changing this file, run `npm run migrations:generate`. The rule that
 * stops double booking is an exclusion constraint, which this file cannot
 * express. It is in the migration 0001_appointments_no_overlap.sql.
 */
export const bookingSchema = pgSchema('booking');

const instant = (name: string) =>
  timestamp(name, { withTimezone: true, mode: 'date' });

/** One row: the business that the app serves. */
export const business = bookingSchema.table(
  'business',
  {
    id: boolean('id').primaryKey().default(true),
    name: text('name').notNull(),
    timeZone: text('time_zone').notNull(),
    currency: text('currency').notNull(),
    slotIntervalMinutes: integer('slot_interval_minutes').notNull(),
    bookingWindowDays: integer('booking_window_days').notNull(),
  },
  (table) => [
    check('business_single_row', sql`${table.id}`),
    check(
      'business_slot_interval_positive',
      sql`${table.slotIntervalMinutes} > 0`,
    ),
    check(
      'business_booking_window_not_negative',
      sql`${table.bookingWindowDays} >= 0`,
    ),
  ],
);

export const services = bookingSchema.table(
  'services',
  {
    id: uuid('id').primaryKey(),
    name: text('name').notNull(),
    priceMinor: integer('price_minor').notNull(),
    durationMinutes: integer('duration_minutes').notNull(),
    offered: boolean('offered').notNull().default(true),
  },
  (table) => [
    check('services_price_not_negative', sql`${table.priceMinor} >= 0`),
    check('services_duration_positive', sql`${table.durationMinutes} > 0`),
  ],
);

export const staffMembers = bookingSchema.table('staff_members', {
  id: uuid('id').primaryKey(),
  name: text('name').notNull(),
  active: boolean('active').notNull().default(true),
  bookable: boolean('bookable').notNull().default(true),
});

export const serviceAssignments = bookingSchema.table(
  'service_assignments',
  {
    staffMemberId: uuid('staff_member_id')
      .notNull()
      .references(() => staffMembers.id),
    serviceId: uuid('service_id')
      .notNull()
      .references(() => services.id),
  },
  (table) => [primaryKey({ columns: [table.staffMemberId, table.serviceId] })],
);

export const workingHours = bookingSchema.table(
  'working_hours',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    staffMemberId: uuid('staff_member_id')
      .notNull()
      .references(() => staffMembers.id),
    /** ISO weekday: Monday is 1, Sunday is 7. */
    weekday: smallint('weekday').notNull(),
    /** Minutes since local midnight. */
    startMinute: smallint('start_minute').notNull(),
    endMinute: smallint('end_minute').notNull(),
  },
  (table) => [
    index('working_hours_staff_member_idx').on(table.staffMemberId),
    check('working_hours_weekday_valid', sql`${table.weekday} between 1 and 7`),
    check(
      'working_hours_minutes_valid',
      sql`0 <= ${table.startMinute} and ${table.startMinute} < ${table.endMinute} and ${table.endMinute} <= 1440`,
    ),
  ],
);

export const customers = bookingSchema.table(
  'customers',
  {
    id: uuid('id').primaryKey(),
    name: text('name').notNull(),
    email: text('email'),
    phone: text('phone'),
    createdAt: instant('created_at').notNull().defaultNow(),
  },
  (table) => [
    check(
      'customers_contact_present',
      sql`${table.email} is not null or ${table.phone} is not null`,
    ),
  ],
);

export const appointments = bookingSchema.table(
  'appointments',
  {
    id: uuid('id').primaryKey(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id),
    serviceId: uuid('service_id')
      .notNull()
      .references(() => services.id),
    staffMemberId: uuid('staff_member_id')
      .notNull()
      .references(() => staffMembers.id),
    startsAt: instant('starts_at').notNull(),
    endsAt: instant('ends_at').notNull(),
    priceMinor: integer('price_minor').notNull(),
    currency: text('currency').notNull(),
    durationMinutes: integer('duration_minutes').notNull(),
    status: text('status').notNull(),
    requestKey: uuid('request_key')
      .notNull()
      .unique('appointments_request_key_unique'),
    createdAt: instant('created_at').notNull(),
  },
  (table) => [
    index('appointments_customer_idx').on(table.customerId),
    check(
      'appointments_ends_after_start',
      sql`${table.startsAt} < ${table.endsAt}`,
    ),
    check(
      'appointments_status_valid',
      sql`${table.status} in ('confirmed', 'cancelled', 'completed', 'no_show')`,
    ),
  ],
);
