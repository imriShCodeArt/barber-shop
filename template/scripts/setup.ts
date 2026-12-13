import { readFile } from 'node:fs/promises';
import { initializeBusinessUseCase } from '@clearweb/rails';
import {
  BaselineRepository,
  BusinessRepository,
  TransactionManagerService,
} from '@clearweb/rails-postgres';
import { z } from 'zod';

import { db, pool } from '@/drizzle';
import {
  issueOwnerPasswordSetup,
  reissueOwnerPasswordSetup,
} from '@/drizzle/owner-password-setup';

const name = z.string().trim().min(1);
const clockTime = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/, {
  message: 'Use a local time in HH:MM format.',
});
const configSchema = z.strictObject({
  business: z.strictObject({
    name,
    timeZone: name,
    currency: name,
    slotIntervalMinutes: z.number().int().default(15),
    bookingWindowDays: z.number().int().default(30),
  }),
  owner: z.strictObject({
    email: z.string().trim().toLowerCase().pipe(z.email()),
    name: name.default('Owner'),
  }),
  services: z
    .array(
      z.strictObject({
        key: name,
        name,
        priceMinor: z.number().int(),
        durationMinutes: z.number().int(),
      }),
    )
    .default([]),
  staff: z
    .array(
      z.strictObject({
        name,
        services: z.array(name).default([]),
        hours: z
          .array(
            z.strictObject({
              weekday: z.number().int(),
              start: clockTime,
              end: clockTime,
            }),
          )
          .default([]),
      }),
    )
    .default([]),
});

type SetupConfig = z.infer<typeof configSchema>;

const minutes = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

function bookingInput(config: SetupConfig) {
  const serviceIds = new Map<string, string>();
  const services = config.services.map(({ key, ...service }, index) => {
    if (serviceIds.has(key))
      throw new Error(`services.${index}.key must be unique.`);
    const id = crypto.randomUUID();
    serviceIds.set(key, id);
    return { ...service, id, offered: true };
  });
  const staff = config.staff.map(({ name, services, hours }, staffIndex) => {
    const id = crypto.randomUUID();
    return {
      id,
      name,
      active: true,
      bookable: true,
      serviceIds: services.map((key, index) => {
        const serviceId = serviceIds.get(key);
        if (!serviceId) {
          throw new Error(
            `staff.${staffIndex}.services.${index} must name a service key in this file.`,
          );
        }
        return serviceId;
      }),
      hours: hours.map(({ weekday, start, end }) => ({
        staffMemberId: id,
        weekday,
        startMinute: minutes(start),
        endMinute: minutes(end),
      })),
    };
  });
  return { business: config.business, services, staff };
}

function ownerSetupURL(input: string): URL {
  const url = new URL(input);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (
    (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    throw new Error('Provide the app origin, using HTTPS for a deployed app.');
  }
  return new URL('/owner-setup', url);
}

async function setup(file: string): Promise<string> {
  const source = await readFile(file, 'utf8');
  let value: unknown;
  try {
    value = JSON.parse(source.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('The setup file is not valid JSON.');
  }
  const config = configSchema.parse(value);
  const input = bookingInput(config);
  return db.transaction(
    async (tx) => {
      const { accountId, token } = await issueOwnerPasswordSetup(
        tx,
        config.owner.email,
      );
      // The booking use case opens a savepoint on this connection. The app's
      // account, password token and booking rows commit (or roll back) together.
      const initialize = initializeBusinessUseCase(
        new BaselineRepository(tx),
        new BusinessRepository(tx),
        new TransactionManagerService(tx),
      );
      await initialize({
        ...input,
        owner: { accountId, name: config.owner.name },
      });
      return token;
    },
    { isolationLevel: 'read committed' },
  );
}

try {
  const [file, origin, ...extra] = process.argv.slice(2);
  if (!file || !origin || extra.length) {
    throw new Error(
      'Usage: npm run db:setup -- <setup.json> <app-origin>\n' +
        '       npm run db:setup -- --reissue-owner-link <app-origin>',
    );
  }
  const link = ownerSetupURL(origin);
  link.hash =
    file === '--reissue-owner-link'
      ? await reissueOwnerPasswordSetup(db)
      : await setup(file);
  console.log(`One-time owner password link:\n${link.href}`);
} catch (error) {
  const validation =
    error instanceof z.ZodError
      ? error
      : error instanceof Error && error.cause instanceof z.ZodError
        ? error.cause
        : undefined;
  if (validation) {
    for (const { path, message } of validation.issues)
      console.error(`${path.join('.') || 'setup'}: ${message}`);
  } else {
    // Drizzle's database errors contain the failed statement and parameters.
    // Keep connection data and business values out of the CLI error output.
    console.error(
      error instanceof Error && !('query' in error)
        ? error.message
        : 'Setup failed in the database. Check the connection and run the migrations.',
    );
  }
  process.exitCode = 1;
} finally {
  await pool.end();
}
