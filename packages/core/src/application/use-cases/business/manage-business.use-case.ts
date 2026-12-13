import { z } from 'zod';

import {
  AccessDeniedError,
  BaselineConflictError,
  ScheduleConflictError,
} from '../../../entities/errors/baseline.js';
import {
  BusinessNotSetUpError,
  InputParseError,
} from '../../../entities/errors/common.js';
import type { Appointment } from '../../../entities/models/appointment.js';
import type {
  ScheduleBlock,
  StaffAccess,
  StaffConfiguration,
  StaffRole,
} from '../../../entities/models/baseline.js';
import {
  businessSchema,
  type Business,
} from '../../../entities/models/business.js';
import {
  serviceSchema,
  type Service,
} from '../../../entities/models/service.js';
import {
  staffMemberSchema,
  workingHoursSchema,
  type StaffMember,
  type WorkingHours,
} from '../../../entities/models/staff-member.js';
import type { ITransaction } from '../../../entities/models/transaction.interface.js';
import {
  fitsWorkingHours,
  intervalsOverlap,
} from '../../../entities/rules/availability.js';
import {
  parseLocalDate,
  zonedLocalToUtc,
} from '../../../entities/rules/time.js';
import type { IBaselineRepository } from '../../repositories/baseline.repository.interface.js';
import type { IBusinessRepository } from '../../repositories/business.repository.interface.js';
import type { IStaffMembersRepository } from '../../repositories/staff-members.repository.interface.js';
import type { ITransactionManagerService } from '../../services/transaction-manager.service.interface.js';

const name = z.string().trim().min(1);
const id = z.uuid().toLowerCase();
// The app owns the sign-in identities. Do not impose the format of a core ID.
const accountIdSchema = z.string().refine((value) => value.trim().length > 0);
// Reject values the integer columns cannot store before calling a repository.
const maxInteger = 2_147_483_647;
const currencies = new Set(Intl.supportedValuesOf('currency'));

const businessInputSchema = businessSchema.extend({
  name,
  timeZone: z
    .string()
    .trim()
    .refine((value) => {
      // Intl also accepts numeric UTC offsets, which are not IANA zone names.
      if (!/^[a-z]/i.test(value)) {
        return false;
      }
      try {
        new Intl.DateTimeFormat('en', { timeZone: value });
        return true;
      } catch {
        return false;
      }
    }),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .refine((value) => currencies.has(value)),
  slotIntervalMinutes: businessSchema.shape.slotIntervalMinutes.max(maxInteger),
  bookingWindowDays: businessSchema.shape.bookingWindowDays.max(maxInteger),
});

const serviceInputSchema = serviceSchema.extend({
  id: id.optional(),
  name,
  priceMinor: serviceSchema.shape.priceMinor.max(maxInteger),
  durationMinutes: serviceSchema.shape.durationMinutes.max(maxInteger),
});

const staffInputSchema = staffMemberSchema.extend({
  id: id.optional(),
  name,
  serviceIds: z.array(id),
});

const localDateTime = z.iso
  .datetime({ local: true, precision: -1 })
  .regex(/T\d{2}:\d{2}$/);
const blockInputSchema = z.object({
  staffMemberId: id.nullable(),
  startsAt: localDateTime,
  endsAt: localDateTime,
});
const accessInputSchema = z.object({
  accountId: accountIdSchema,
  staffMemberId: id,
  role: z.enum(['owner', 'staff']),
});
const bootstrapInputSchema = z.object({ accountId: accountIdSchema, name });

const setupInputSchema = z.object({
  business: businessInputSchema,
  owner: bootstrapInputSchema,
  services: z.array(serviceInputSchema.extend({ id })),
  staff: z.array(
    staffInputSchema.extend({ id, hours: z.array(workingHoursSchema) }),
  ),
});

type BusinessConfiguration = {
  role: StaffRole;
  business: Business | undefined;
  services: Service[];
  staff: StaffConfiguration[];
  blocks: ScheduleBlock[];
  access: StaffAccess[];
};

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    throw new InputParseError('Invalid business configuration input.', {
      cause: parsed.error,
    });
  }
  return parsed.data;
}

function normalizeHours(staffMemberId: string, input: WorkingHours[]) {
  const hours = parse(z.array(workingHoursSchema), input).sort(
    (a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute,
  );
  const normalized: WorkingHours[] = [];
  for (const interval of hours) {
    if (interval.staffMemberId.toLowerCase() !== staffMemberId) {
      throw new InputParseError(
        'Working hours must belong to this staff member.',
      );
    }
    const previous = normalized.at(-1);
    if (previous?.weekday === interval.weekday) {
      if (interval.startMinute < previous.endMinute) {
        throw new InputParseError('Working hours cannot overlap.');
      }
      if (interval.startMinute === previous.endMinute) {
        previous.endMinute = interval.endMinute;
        continue;
      }
    }
    normalized.push({ ...interval, staffMemberId });
  }
  return normalized;
}

function toInstant(local: string, timeZone: string): Date {
  const instant = zonedLocalToUtc(
    timeZone,
    parseLocalDate(local.slice(0, 10)),
    Number(local.slice(11, 13)),
    Number(local.slice(14, 16)),
  );
  if (!instant) {
    throw new InputParseError(
      'A schedule block cannot start or end at a skipped or repeated local time.',
    );
  }
  return instant;
}

function rejectAffected(appointments: Appointment[]): void {
  if (appointments.length) {
    throw new ScheduleConflictError(
      appointments.map(({ id, startsAt, staffMemberId }) => ({
        id,
        startsAt,
        staffMemberId,
      })),
    );
  }
}

function preventLastOwnerRemoval(access: StaffAccess[], accountId: string) {
  if (
    access.some(
      (entry) => entry.accountId === accountId && entry.role === 'owner',
    ) &&
    !access.some(
      (entry) => entry.accountId !== accountId && entry.role === 'owner',
    )
  ) {
    throw new BaselineConflictError(
      'The business must keep at least one owner.',
    );
  }
}

/** For database initialization by an operator, not a user-facing action. */
export function initializeBusinessUseCase(
  repo: IBaselineRepository,
  businessRepository: IBusinessRepository,
  transactionManagerService: ITransactionManagerService,
) {
  return (input: z.input<typeof setupInputSchema>): Promise<void> =>
    transactionManagerService.startTransaction(
      async (tx) => {
        const { business, owner, services, staff } = parse(
          setupInputSchema,
          input,
        );
        const serviceIds = new Set(services.map((service) => service.id));
        if (
          serviceIds.size !== services.length ||
          new Set(staff.map((member) => member.id)).size !== staff.length
        ) {
          throw new InputParseError(
            'Initial service and staff IDs must be unique.',
          );
        }
        const initialStaff = staff.map(
          ({ hours, serviceIds: assigned, ...member }) => {
            if (assigned.some((serviceId) => !serviceIds.has(serviceId))) {
              throw new InputParseError(
                'A staff member can only be assigned to existing services.',
              );
            }
            return {
              member,
              serviceIds: [...new Set(assigned)],
              hours: normalizeHours(member.id, hours),
            };
          },
        );
        if (
          (await businessRepository.getBusiness(tx)) ||
          (await repo.listStaffAccess(tx)).length ||
          (await repo.listServices(tx)).length ||
          (await repo.listStaffMembers(tx)).length ||
          (await repo.listScheduleBlocks(tx)).length ||
          (await repo.hasAppointments(tx))
        ) {
          throw new BaselineConflictError(
            'Setup requires an empty database. Nothing was changed.',
          );
        }

        await repo.saveBusiness(business, tx);
        for (const service of services) await repo.saveService(service, tx);
        for (const { member, serviceIds, hours } of initialStaff) {
          await repo.saveStaffMember(member, serviceIds, tx);
          await repo.replaceWorkingHours(member.id, hours, tx);
        }
        const staffMemberId = crypto.randomUUID();
        await repo.saveStaffMember(
          {
            id: staffMemberId,
            name: owner.name,
            active: true,
            bookable: false,
          },
          [],
          tx,
        );
        await repo.saveStaffAccess(
          { accountId: owner.accountId, staffMemberId, role: 'owner' },
          tx,
        );
      },
      undefined,
      'configuration',
    );
}

export type IManageBusinessUseCase = ReturnType<typeof manageBusinessUseCase>;

export function manageBusinessUseCase(
  repo: IBaselineRepository,
  businessRepository: IBusinessRepository,
  staffMembersRepository: IStaffMembersRepository,
  transactionManagerService: ITransactionManagerService,
) {
  async function requireAccess(
    accountId: string,
    tx: ITransaction,
    ownerOnly = false,
  ) {
    const access = await repo.getStaffAccess(
      parse(accountIdSchema, accountId),
      tx,
    );
    if (!access || (ownerOnly && access.role !== 'owner')) {
      throw new AccessDeniedError();
    }
    return access;
  }

  function configure<T>(
    accountId: string,
    change: (tx: ITransaction) => Promise<T>,
    ownerOnly = false,
  ): Promise<T> {
    return transactionManagerService.startTransaction(
      async (tx) => {
        await requireAccess(accountId, tx, ownerOnly);
        return change(tx);
      },
      undefined,
      'configuration',
    );
  }

  async function requireStaffMember(staffMemberId: string, tx: ITransaction) {
    if (!(await staffMembersRepository.getStaffMember(staffMemberId, tx))) {
      throw new InputParseError('The staff member does not exist.');
    }
  }

  async function requireBusiness(tx: ITransaction): Promise<Business> {
    const business = await businessRepository.getBusiness(tx);
    if (!business) {
      throw new BusinessNotSetUpError();
    }
    return business;
  }

  return {
    get(accountId: string): Promise<BusinessConfiguration> {
      return transactionManagerService.startTransaction(async (tx) => {
        const { role } = await requireAccess(accountId, tx);
        // A transaction runs on one PostgreSQL connection.
        const business = await businessRepository.getBusiness(tx);
        const services = await repo.listServices(tx);
        const members = await repo.listStaffMembers(tx);
        const blocks = await repo.listScheduleBlocks(tx);
        const access = role === 'owner' ? await repo.listStaffAccess(tx) : [];
        const staff: StaffConfiguration[] = [];
        for (const member of members) {
          staff.push({
            ...member,
            serviceIds: await repo.listAssignedServices(member.id, tx),
            hours: await staffMembersRepository.listWorkingHours(member.id, tx),
          });
        }
        return { role, business, services, staff, blocks, access };
      });
    },

    saveBusiness(accountId: string, input: Business): Promise<void> {
      return configure(accountId, async (tx) => {
        const business = parse(businessInputSchema, input);
        const current = await businessRepository.getBusiness(tx);
        if (
          current &&
          (current.timeZone !== business.timeZone ||
            current.currency !== business.currency) &&
          (await repo.hasAppointments(tx))
        ) {
          throw new BaselineConflictError(
            'The business time zone and currency cannot change after an appointment exists.',
          );
        }
        await repo.saveBusiness(business, tx);
      });
    },

    saveService(
      accountId: string,
      input: Omit<Service, 'id'> & { id?: string },
    ): Promise<void> {
      return configure(accountId, async (tx) => {
        const service = parse(serviceInputSchema, input);
        await repo.saveService(
          { ...service, id: service.id ?? crypto.randomUUID() },
          tx,
        );
      });
    },

    saveStaff(
      accountId: string,
      input: Omit<StaffMember, 'id'> & { id?: string; serviceIds: string[] },
    ): Promise<void> {
      return configure(accountId, async (tx) => {
        const { serviceIds, ...member } = parse(staffInputSchema, input);
        if (serviceIds.length) {
          const known = new Set(
            (await repo.listServices(tx)).map((service) => service.id),
          );
          if (serviceIds.some((serviceId) => !known.has(serviceId))) {
            throw new InputParseError(
              'A staff member can only be assigned to existing services.',
            );
          }
        }
        await repo.saveStaffMember(
          { ...member, id: member.id ?? crypto.randomUUID() },
          [...new Set(serviceIds)],
          tx,
        );
      });
    },

    replaceHours(
      accountId: string,
      staffMemberId: string,
      input: WorkingHours[],
    ): Promise<void> {
      return configure(accountId, async (tx) => {
        const memberId = parse(id, staffMemberId);
        const hours = normalizeHours(memberId, input);
        await requireStaffMember(memberId, tx);
        const appointments = await repo.listConfirmedAppointments(memberId, tx);
        if (appointments.length) {
          const { timeZone } = await requireBusiness(tx);
          rejectAffected(
            appointments.filter(
              (interval) =>
                !fitsWorkingHours({
                  interval,
                  timeZone,
                  hours,
                }),
            ),
          );
        }
        await repo.replaceWorkingHours(memberId, hours, tx);
      });
    },

    addBlock(
      accountId: string,
      input: { staffMemberId: string | null; startsAt: string; endsAt: string },
    ): Promise<void> {
      return configure(accountId, async (tx) => {
        const block = parse(blockInputSchema, input);
        const { timeZone } = await requireBusiness(tx);
        if (block.staffMemberId !== null) {
          await requireStaffMember(block.staffMemberId, tx);
        }
        const startsAt = toInstant(block.startsAt, timeZone);
        const endsAt = toInstant(block.endsAt, timeZone);
        if (!(startsAt < endsAt)) {
          throw new InputParseError(
            'A schedule block must end after it starts.',
          );
        }
        const interval = { startsAt, endsAt };
        const appointments = await repo.listConfirmedAppointments(
          block.staffMemberId,
          tx,
        );
        rejectAffected(
          appointments.filter((appointment) =>
            intervalsOverlap(appointment, interval),
          ),
        );
        await repo.addScheduleBlock(
          {
            id: crypto.randomUUID(),
            staffMemberId: block.staffMemberId,
            ...interval,
          },
          tx,
        );
      });
    },

    removeBlock(accountId: string, blockId: string): Promise<void> {
      return configure(accountId, (tx) =>
        repo.deleteScheduleBlock(parse(id, blockId), tx),
      );
    },

    grantAccess(accountId: string, input: StaffAccess): Promise<void> {
      return configure(
        accountId,
        async (tx) => {
          const access = parse(accessInputSchema, input);
          await requireStaffMember(access.staffMemberId, tx);
          const all = await repo.listStaffAccess(tx);
          if (access.role === 'staff') {
            preventLastOwnerRemoval(all, access.accountId);
          }
          if (
            all.some(
              (entry) =>
                entry.staffMemberId === access.staffMemberId &&
                entry.accountId !== access.accountId,
            )
          ) {
            throw new BaselineConflictError(
              'This staff member already has a sign-in account.',
            );
          }
          await repo.saveStaffAccess(access, tx);
        },
        true,
      );
    },

    revokeAccess(accountId: string, targetAccountId: string): Promise<void> {
      return configure(
        accountId,
        async (tx) => {
          const target = parse(accountIdSchema, targetAccountId);
          const all = await repo.listStaffAccess(tx);
          preventLastOwnerRemoval(all, target);
          if (all.some((entry) => entry.accountId === target)) {
            await repo.deleteStaffAccess(target, tx);
          }
        },
        true,
      );
    },

    /** Only for an operator's setup command; never expose this as a user action. */
    bootstrapOwner(input: { accountId: string; name: string }): Promise<void> {
      return transactionManagerService.startTransaction(
        async (tx) => {
          const { accountId, name } = parse(bootstrapInputSchema, input);
          const owners = (await repo.listStaffAccess(tx)).filter(
            ({ role }) => role === 'owner',
          );
          if (owners.some((owner) => owner.accountId === accountId)) {
            return;
          }
          if (owners.length) {
            throw new BaselineConflictError(
              'The business already has an owner.',
            );
          }
          const staffMemberId = crypto.randomUUID();
          await repo.saveStaffMember(
            { id: staffMemberId, name, active: true, bookable: false },
            [],
            tx,
          );
          await repo.saveStaffAccess(
            { accountId, staffMemberId, role: 'owner' },
            tx,
          );
        },
        undefined,
        'configuration',
      );
    },
  };
}
