import { z } from 'zod';

import {
  AccessDeniedError,
  BaselineConflictError,
  GuestBookingTokenExpiredError,
} from '../../../entities/errors/baseline.js';
import {
  DuplicateRequestError,
  SlotUnavailableError,
} from '../../../entities/errors/booking.js';
import {
  BusinessNotSetUpError,
  InputParseError,
} from '../../../entities/errors/common.js';
import type { ManagedAppointment } from '../../../entities/models/baseline.js';
import { customerContactSchema } from '../../../entities/models/customer.js';
import type { ITransaction } from '../../../entities/models/transaction.interface.js';
import {
  findStartProblem,
  listFreeStarts,
  type TimeInterval,
} from '../../../entities/rules/availability.js';
import {
  localDayRange,
  parseLocalDate,
  zonedLocalToUtc,
} from '../../../entities/rules/time.js';
import type { IAppointmentsRepository } from '../../repositories/appointments.repository.interface.js';
import type { IBaselineRepository } from '../../repositories/baseline.repository.interface.js';
import type { IBusinessRepository } from '../../repositories/business.repository.interface.js';
import type { ICustomersRepository } from '../../repositories/customers.repository.interface.js';
import type { IServicesRepository } from '../../repositories/services.repository.interface.js';
import type { IStaffMembersRepository } from '../../repositories/staff-members.repository.interface.js';
import type { IClockService } from '../../services/clock.service.interface.js';
import type { ITransactionManagerService } from '../../services/transaction-manager.service.interface.js';
import { loadBookablePair, type BookablePair } from './bookable-pair.js';

const accountIdSchema = z
  .string()
  .refine((id) => id.trim().length > 0 && !id.includes('\0'));
const tokenSchema = z.string().regex(/^[0-9a-f]{64}$/i);
const accessSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('guest'), token: tokenSchema }),
  z.object({ kind: z.literal('customer'), accountId: accountIdSchema }),
  z.object({ kind: z.literal('staff'), accountId: accountIdSchema }),
]);
const bookingAccessSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('guest'), guestToken: tokenSchema }),
  z.object({ mode: z.literal('customer'), accountId: accountIdSchema }),
  z.object({ mode: z.literal('staff'), accountId: accountIdSchema }),
]);
const targetSchema = z.object({ access: accessSchema, id: z.uuid() });
const instantSchema = z.union([
  z.iso.datetime({ offset: true }),
  z.iso.datetime({ offset: true, precision: -1 }),
]);
const startSchema = z.union([
  z.date().transform((date) => new Date(date)),
  instantSchema,
  z.iso.datetime({ local: true }),
]);
const localDateSchema = z.iso.date();
const bookingSchema = z.object({
  serviceId: z.uuid(),
  staffMemberId: z.uuid(),
  startsAt: startSchema,
  customer: customerContactSchema,
  requestKey: z.uuid(),
});
const scheduleSchema = z.object({
  localDate: localDateSchema,
  staffMemberId: z.uuid().optional(),
});
const timesSchema = z.object({
  staffMemberId: z.uuid(),
  localDate: localDateSchema,
});
const rescheduleSchema = z.object({
  staffMemberId: z.uuid(),
  startsAt: startSchema,
});
const statusSchema = z.object({
  status: z.enum(['cancelled', 'completed', 'no_show']),
});

export type AppointmentAccess = z.input<typeof accessSchema>;
type Target = z.input<typeof targetSchema>;
type BookInput = z.input<typeof bookingAccessSchema> &
  z.input<typeof bookingSchema>;
type Actor =
  | { kind: 'guest'; hash: string }
  | Exclude<AppointmentAccess, { kind: 'guest' }>;

const MINUTE_MS = 60_000;
const GUEST_BOOKING_TOKEN_TTL = 15 * MINUTE_MS;
const EXACT_MINUTE_DATETIME =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::00(?:\.0+)?)?(?:Z|[+-]\d{2}:\d{2})?$/;
const EMPTY_HASH = '0'.repeat(64);

function parse<T extends z.ZodType>(
  schema: T,
  input: unknown,
  message: string,
): z.output<T> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    throw new InputParseError(message, { cause: parsed.error });
  }
  return parsed.data;
}

function parseAccess<T extends z.ZodType>(
  schema: T,
  input: unknown,
): z.output<T> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    throw new AccessDeniedError();
  }
  return parsed.data;
}

async function hashGuestToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(token),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

function newGuestToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(
    '',
  );
}

async function toActor(access: AppointmentAccess): Promise<Actor> {
  return access.kind === 'guest'
    ? { kind: 'guest', hash: await hashGuestToken(access.token) }
    : access;
}

/** Compare every character even if a different character (or no hash) was found. */
function matchesHash(stored: string | undefined, hash: string): boolean {
  const other = stored ?? EMPTY_HASH;
  let mismatch = other.length ^ hash.length;
  for (let i = 0; i < hash.length; i += 1) {
    mismatch |= other.charCodeAt(i) ^ hash.charCodeAt(i);
  }
  return mismatch === 0 && stored !== undefined;
}

function resolveStart(
  value: Date | string,
  timeZone: string,
  staff: boolean,
): Date {
  if (value instanceof Date) {
    return value;
  }
  const isInstant = instantSchema.safeParse(value).success;
  if (!isInstant && !staff) {
    throw new InputParseError('An exact start time with an offset is required');
  }
  // Date would truncate seconds smaller than one millisecond.
  if (!EXACT_MINUTE_DATETIME.test(value)) {
    throw new SlotUnavailableError('off_grid');
  }
  if (isInstant) {
    return new Date(value);
  }
  const startsAt = zonedLocalToUtc(
    timeZone,
    parseLocalDate(value.slice(0, 10)),
    Number(value.slice(11, 13)),
    Number(value.slice(14, 16)),
  );
  if (!startsAt) {
    throw new InputParseError('That local time is skipped or repeated');
  }
  return startsAt;
}

function requireUpcoming(appointment: ManagedAppointment, now: Date): void {
  if (appointment.status !== 'confirmed' || !(now < appointment.startsAt)) {
    throw new BaselineConflictError(
      'Only upcoming confirmed appointments can be changed.',
    );
  }
}

export type IManageAppointmentsUseCase = ReturnType<
  typeof manageAppointmentsUseCase
>;

export function manageAppointmentsUseCase(
  repo: IBaselineRepository,
  businessRepository: IBusinessRepository,
  servicesRepository: IServicesRepository,
  staffMembersRepository: IStaffMembersRepository,
  appointmentsRepository: IAppointmentsRepository,
  customersRepository: ICustomersRepository,
  transactionManagerService: ITransactionManagerService,
  clockService: IClockService,
) {
  const pairRepositories = {
    businessRepository,
    servicesRepository,
    staffMembersRepository,
  };

  async function requireStaff(accountId: string, tx: ITransaction) {
    const access = await repo.getStaffAccess(accountId, tx);
    if (access?.role !== 'owner' && access?.role !== 'staff') {
      throw new AccessDeniedError();
    }
  }

  async function readAuthorized(
    actor: Actor,
    id: string,
    tx: ITransaction,
    forUpdate = false,
  ): Promise<ManagedAppointment> {
    let customerId: string | undefined;
    if (actor.kind === 'staff') {
      await requireStaff(actor.accountId, tx);
    } else if (actor.kind === 'guest') {
      if (!matchesHash(await repo.getGuestTokenHash(id, tx), actor.hash)) {
        throw new AccessDeniedError();
      }
    } else {
      const customer = await repo.getCustomerForAccount(actor.accountId, tx);
      if (!customer) {
        throw new AccessDeniedError();
      }
      customerId = customer.id;
    }
    const appointment = await repo.getManagedAppointment(id, tx, forUpdate);
    if (
      !appointment ||
      (customerId !== undefined && appointment.customerId !== customerId)
    ) {
      throw new AccessDeniedError();
    }
    return appointment;
  }

  async function findRetry(actor: Actor, requestKey: string, tx: ITransaction) {
    const existing = await appointmentsRepository.findAppointmentByRequestKey(
      requestKey,
      tx,
    );
    return existing ? readAuthorized(actor, existing.id, tx) : undefined;
  }

  async function checkedInterval(
    pair: BookablePair,
    staffMemberId: string,
    start: Date | string,
    durationMinutes: number,
    manual: boolean,
    tx: ITransaction,
    excludeAppointmentId?: string,
  ): Promise<TimeInterval> {
    const startsAt = resolveStart(start, pair.business.timeZone, manual);
    const endsAt = new Date(startsAt.getTime() + durationMinutes * MINUTE_MS);
    if (!Number.isFinite(endsAt.getTime())) {
      throw new SlotUnavailableError('outside_hours');
    }
    const busy = await appointmentsRepository.listBusyIntervals(
      staffMemberId,
      { startsAt, endsAt },
      tx,
      excludeAppointmentId,
    );
    const problem = findStartProblem({
      startsAt,
      durationMinutes,
      timeZone: pair.business.timeZone,
      slotIntervalMinutes: pair.business.slotIntervalMinutes,
      bookingWindowDays: pair.business.bookingWindowDays,
      hours: pair.hours,
      busy,
      now: clockService.now(),
      manual,
    });
    if (problem) {
      throw new SlotUnavailableError(problem);
    }
    return { startsAt, endsAt };
  }

  return {
    /** Issues a random capability. Only its short-lived hash is saved before booking. */
    async issueGuestToken(): Promise<string> {
      const token = newGuestToken();
      const hash = await hashGuestToken(token);
      await transactionManagerService.startTransaction(async (tx) => {
        const issuedAt = clockService.now();
        await repo.issueGuestTokenHash(
          {
            hash,
            issuedAt,
            expiresAt: new Date(issuedAt.getTime() + GUEST_BOOKING_TOKEN_TTL),
          },
          tx,
        );
      });
      return token;
    },

    async book(input: BookInput): Promise<ManagedAppointment> {
      const access = parseAccess(bookingAccessSchema, input);
      const actor = await toActor(
        access.mode === 'guest'
          ? { kind: 'guest', token: access.guestToken }
          : { kind: access.mode, accountId: access.accountId },
      );
      const { serviceId, staffMemberId, startsAt, customer, requestKey } =
        parse(bookingSchema, input, 'Invalid booking request');
      try {
        return await transactionManagerService.startTransaction(async (tx) => {
          if (actor.kind === 'staff') {
            await requireStaff(actor.accountId, tx);
          } else if (actor.kind === 'customer') {
            await repo.lockCustomerAccount(actor.accountId, tx);
          }
          const first = await findRetry(actor, requestKey, tx);
          if (first) {
            return first;
          }

          if (
            actor.kind === 'guest' &&
            !(await repo.consumeGuestTokenHash(
              actor.hash,
              clockService.now(),
              tx,
            ))
          ) {
            // A concurrent retry may have used this draft and committed while we waited.
            const retry = await findRetry(actor, requestKey, tx);
            if (retry) return retry;
            throw new GuestBookingTokenExpiredError();
          }

          const pair = await loadBookablePair(
            pairRepositories,
            serviceId,
            staffMemberId,
            tx,
          );
          const interval = await checkedInterval(
            pair,
            staffMemberId,
            startsAt,
            pair.service.durationMinutes,
            actor.kind === 'staff',
            tx,
          );
          const linked =
            actor.kind === 'customer'
              ? await repo.getCustomerForAccount(actor.accountId, tx)
              : undefined;
          const saved =
            linked ??
            (await customersRepository.createCustomer(
              {
                id: crypto.randomUUID(),
                name: customer.name,
                email: customer.email ?? null,
                phone: customer.phone ?? null,
              },
              tx,
            ));
          const createdAt = clockService.now();
          if (!(createdAt < interval.startsAt)) {
            throw new SlotUnavailableError('past');
          }
          const appointment = await appointmentsRepository.createAppointment(
            {
              id: crypto.randomUUID(),
              customerId: saved.id,
              serviceId,
              staffMemberId,
              ...interval,
              priceMinor: pair.service.priceMinor,
              currency: pair.business.currency,
              durationMinutes: pair.service.durationMinutes,
              status: 'confirmed',
              requestKey,
              createdAt,
            },
            tx,
          );
          if (actor.kind === 'guest') {
            await repo.saveGuestTokenHash(appointment.id, actor.hash, tx);
          } else if (actor.kind === 'customer' && !linked) {
            await repo.linkCustomerAccount(actor.accountId, saved.id, tx);
          }
          return {
            ...appointment,
            customer: saved,
            staffName: pair.staffMember.name,
            serviceName: pair.service.name,
          };
        });
      } catch (error) {
        // A concurrent copy may have committed between our key and slot checks.
        if (
          error instanceof DuplicateRequestError ||
          error instanceof SlotUnavailableError
        ) {
          const first = await transactionManagerService.startTransaction((tx) =>
            findRetry(actor, requestKey, tx),
          );
          if (first) {
            return first;
          }
        }
        throw error;
      }
    },

    /**
     * Saves one guest appointment to a signed-in account.
     * The private link is required. A matching email or phone is not.
     * Price, duration, time, service, staff and status stay as booked.
     */
    async claimGuestAppointment(input: {
      accountId: string;
      id: string;
      guestToken: string;
    }): Promise<ManagedAppointment> {
      const parsed = parseAccess(
        z.object({
          accountId: accountIdSchema,
          id: z.uuid(),
          guestToken: tokenSchema,
        }),
        input,
      );
      const hash = await hashGuestToken(parsed.guestToken);
      return transactionManagerService.startTransaction(async (tx) => {
        await repo.lockCustomerAccount(parsed.accountId, tx);
        if (!matchesHash(await repo.getGuestTokenHash(parsed.id, tx), hash)) {
          throw new AccessDeniedError();
        }
        const appointment = await repo.getManagedAppointment(
          parsed.id,
          tx,
          true,
        );
        if (!appointment) {
          throw new AccessDeniedError();
        }
        const ownerAccount = await repo.getAccountIdForCustomer(
          appointment.customerId,
          tx,
        );
        if (ownerAccount === parsed.accountId) {
          return appointment;
        }
        if (ownerAccount) {
          throw new AccessDeniedError();
        }
        const linked = await repo.getCustomerForAccount(parsed.accountId, tx);
        if (!linked || linked.id === appointment.customerId) {
          if (!linked) {
            await repo.linkCustomerAccount(
              parsed.accountId,
              appointment.customerId,
              tx,
            );
          }
          return appointment;
        }
        const previousCustomerId = appointment.customerId;
        const moved = await repo.moveAppointmentToCustomer(
          parsed.id,
          linked.id,
          tx,
        );
        const remaining = await repo.listCustomerAppointments(
          previousCustomerId,
          tx,
        );
        const stillLinked = await repo.getAccountIdForCustomer(
          previousCustomerId,
          tx,
        );
        if (remaining.length === 0 && stillLinked === undefined) {
          await customersRepository.deleteCustomer(previousCustomerId, tx);
        }
        return moved;
      });
    },

    async get(input: Target): Promise<ManagedAppointment> {
      const { access, id } = parseAccess(targetSchema, input);
      const actor = await toActor(access);
      return transactionManagerService.startTransaction((tx) =>
        readAuthorized(actor, id, tx),
      );
    },

    async listMine(accountId: string): Promise<ManagedAppointment[]> {
      const id = parseAccess(accountIdSchema, accountId);
      return transactionManagerService.startTransaction(async (tx) => {
        const customer = await repo.getCustomerForAccount(id, tx);
        if (!customer) {
          return [];
        }
        const appointments = await repo.listCustomerAppointments(
          customer.id,
          tx,
        );
        const now = clockService.now();
        return appointments
          .filter(
            (appointment) =>
              appointment.customerId === customer.id &&
              appointment.status === 'confirmed' &&
              now < appointment.startsAt,
          )
          .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
      });
    },

    async listSchedule(
      input: { accountId: string } & z.input<typeof scheduleSchema>,
    ): Promise<{ timeZone: string; appointments: ManagedAppointment[] }> {
      const { accountId } = parseAccess(
        z.object({ accountId: accountIdSchema }),
        input,
      );
      return transactionManagerService.startTransaction(async (tx) => {
        await requireStaff(accountId, tx);
        const { localDate, staffMemberId } = parse(
          scheduleSchema,
          input,
          'Invalid schedule request',
        );
        const business = await businessRepository.getBusiness(tx);
        if (!business) {
          throw new BusinessNotSetUpError();
        }
        const { timeZone } = business;
        const range = localDayRange(parseLocalDate(localDate), timeZone);
        const appointments =
          range.startsAt < range.endsAt
            ? await repo.listSchedule(range, staffMemberId, tx)
            : [];
        return { timeZone, appointments };
      });
    },

    async listRescheduleTimes(
      input: Target & z.input<typeof timesSchema>,
    ): Promise<Date[]> {
      const { access, id } = parseAccess(targetSchema, input);
      const actor = await toActor(access);
      return transactionManagerService.startTransaction(async (tx) => {
        const appointment = await readAuthorized(actor, id, tx);
        requireUpcoming(appointment, clockService.now());
        const { staffMemberId, localDate } = parse(
          timesSchema,
          input,
          'Invalid reschedule availability request',
        );
        const pair = await loadBookablePair(
          pairRepositories,
          appointment.serviceId,
          staffMemberId,
          tx,
        );
        const range = localDayRange(
          parseLocalDate(localDate),
          pair.business.timeZone,
        );
        const busy =
          range.startsAt < range.endsAt
            ? await appointmentsRepository.listBusyIntervals(
                staffMemberId,
                range,
                tx,
                id,
              )
            : [];
        const now = clockService.now();
        requireUpcoming(appointment, now);
        return listFreeStarts({
          localDate,
          durationMinutes: appointment.durationMinutes,
          timeZone: pair.business.timeZone,
          slotIntervalMinutes: pair.business.slotIntervalMinutes,
          bookingWindowDays: pair.business.bookingWindowDays,
          hours: pair.hours,
          busy,
          now,
          manual: actor.kind === 'staff',
        });
      });
    },

    async reschedule(
      input: Target & z.input<typeof rescheduleSchema>,
    ): Promise<ManagedAppointment> {
      const { access, id } = parseAccess(targetSchema, input);
      const actor = await toActor(access);
      return transactionManagerService.startTransaction(async (tx) => {
        const appointment = await readAuthorized(actor, id, tx, true);
        requireUpcoming(appointment, clockService.now());
        const { staffMemberId, startsAt } = parse(
          rescheduleSchema,
          input,
          'Invalid reschedule request',
        );
        const pair = await loadBookablePair(
          pairRepositories,
          appointment.serviceId,
          staffMemberId,
          tx,
        );
        const interval = await checkedInterval(
          pair,
          staffMemberId,
          startsAt,
          appointment.durationMinutes,
          actor.kind === 'staff',
          tx,
          id,
        );
        const now = clockService.now();
        requireUpcoming(appointment, now);
        if (!(now < interval.startsAt)) {
          throw new SlotUnavailableError('past');
        }
        return repo.updateAppointment(id, { staffMemberId, ...interval }, tx);
      });
    },

    async updateStatus(
      input: Target & z.input<typeof statusSchema>,
    ): Promise<ManagedAppointment> {
      const { access, id } = parseAccess(targetSchema, input);
      const actor = await toActor(access);
      return transactionManagerService.startTransaction(async (tx) => {
        const appointment = await readAuthorized(actor, id, tx, true);
        const { status } = parse(
          statusSchema,
          input,
          'Invalid appointment status',
        );
        if (status === 'cancelled') {
          requireUpcoming(appointment, clockService.now());
        } else {
          if (actor.kind !== 'staff') {
            throw new AccessDeniedError();
          }
          if (
            appointment.status !== 'confirmed' ||
            clockService.now() < appointment.startsAt
          ) {
            throw new BaselineConflictError(
              'Attendance can only be recorded for a confirmed appointment that has started.',
            );
          }
        }
        return repo.updateAppointment(id, { status }, tx);
      });
    },
  };
}
