// Fills an empty database with a sample business, so that the app can be
// tried straight away. It does nothing when a business already exists.
import { schema, TransactionManagerService } from '@clearweb/rails-postgres';

import { db, pool } from '@/drizzle';

const HOUR = 60;

const services = [
  {
    id: crypto.randomUUID(),
    name: 'Haircut',
    priceMinor: 2500,
    durationMinutes: 30,
  },
  {
    id: crypto.randomUUID(),
    name: 'Beard trim',
    priceMinor: 1200,
    durationMinutes: 15,
  },
  {
    id: crypto.randomUUID(),
    name: 'Haircut and beard trim',
    priceMinor: 3400,
    durationMinutes: 45,
  },
];

const staffMembers = [
  {
    id: crypto.randomUUID(),
    name: 'Alex',
    services,
    // Monday to Friday, with a lunch break.
    weekdays: [1, 2, 3, 4, 5],
    hours: [
      { startMinute: 9 * HOUR, endMinute: 13 * HOUR },
      { startMinute: 14 * HOUR, endMinute: 17 * HOUR },
    ],
  },
  {
    id: crypto.randomUUID(),
    name: 'Sam',
    services: services.slice(0, 1),
    // Tuesday to Saturday.
    weekdays: [2, 3, 4, 5, 6],
    hours: [{ startMinute: 10 * HOUR, endMinute: 18 * HOUR }],
  },
  {
    id: crypto.randomUUID(),
    name: 'Jordan',
    services: services.slice(0, 1),
    // Monday to Friday, haircut only.
    weekdays: [1, 2, 3, 4, 5],
    hours: [{ startMinute: 11 * HOUR, endMinute: 16 * HOUR }],
  },
];

try {
  const existingName = await db.transaction(
    async (tx) => {
      // Take the same configuration lock as db:setup. Seed and setup must not
      // both think they are writing to a new business.
      return new TransactionManagerService(tx).startTransaction(
        async () => {
          const [existing] = await tx.select().from(schema.business).limit(1);
          if (existing) return existing.name;

          await tx.insert(schema.business).values({
            name: 'Example Studio',
            timeZone: 'Europe/London',
            currency: 'GBP',
            slotIntervalMinutes: 15,
            bookingWindowDays: 30,
          });
          await tx.insert(schema.services).values(services);
          for (const staffMember of staffMembers) {
            await tx
              .insert(schema.staffMembers)
              .values({ id: staffMember.id, name: staffMember.name });
            await tx.insert(schema.serviceAssignments).values(
              staffMember.services.map((service) => ({
                staffMemberId: staffMember.id,
                serviceId: service.id,
              })),
            );
            await tx.insert(schema.workingHours).values(
              staffMember.weekdays.flatMap((weekday) =>
                staffMember.hours.map((hours) => ({
                  staffMemberId: staffMember.id,
                  weekday,
                  ...hours,
                })),
              ),
            );
          }
          return undefined;
        },
        undefined,
        'configuration',
      );
    },
    { isolationLevel: 'read committed' },
  );
  if (existingName !== undefined) {
    console.log(`"${existingName}" is already set up. Nothing was changed.`);
  } else {
    console.log('Added the sample business "Example Studio".');
  }
} finally {
  await pool.end();
}
