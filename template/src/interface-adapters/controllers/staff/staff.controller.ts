import {
  AccessDeniedError,
  businessSchema,
  customerContactSchema,
  InputParseError,
  serviceSchema,
  staffMemberSchema,
  type IManageAppointmentsUseCase,
  type IManageBusinessUseCase,
  type ManagedAppointment,
} from '@barber-shop/core';
import { z } from 'zod';

import type { IAccountsRepository } from '@/src/application/repositories/accounts.repository.interface';
import type { IAuthenticationService } from '@/src/application/services/authentication.service.interface';
import { UnauthenticatedError } from '@/src/entities/errors/auth';

const id = z.uuid();
const optionalId = id.optional();
const accountIdInput = z
  .string()
  .refine((value) => value.trim().length > 0 && !value.includes('\0'));
const name = z.string().trim().min(1);
const localDate = z.iso.date();
const localDateTime = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/)
  .refine((value) => localDate.safeParse(value.slice(0, 10)).success);

const integer = z.preprocess(
  (value) =>
    typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value,
  z.int(),
);

const optionalText = z
  .string()
  .trim()
  .transform((value) => value || undefined);
const timeOfDay = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const endOfDay = /^(?:(?:[01]\d|2[0-3]):[0-5]\d|24:00)$/;
const toMinutes = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

const businessInput = businessSchema.extend({
  name,
  timeZone: name,
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/),
  slotIntervalMinutes: integer.pipe(z.int().positive()),
  bookingWindowDays: integer.pipe(z.int().nonnegative()),
});
const serviceInput = serviceSchema.extend({
  id: optionalId,
  name,
  priceMinor: integer.pipe(z.int().nonnegative()),
  durationMinutes: integer.pipe(z.int().positive()),
});
const staffInput = staffMemberSchema.extend({
  id: optionalId,
  name,
  serviceIds: z.array(id),
});
const hoursInput = z.object({
  staffMemberId: id,
  hours: z.array(
    z.object({
      weekday: integer.pipe(z.int().min(1).max(7)),
      startMinute: z.string().regex(timeOfDay).transform(toMinutes),
      endMinute: z.string().regex(endOfDay).transform(toMinutes),
    }),
  ),
});
const blockInput = z.object({
  staffMemberId: id.nullable(),
  startsAt: localDateTime,
  endsAt: localDateTime,
});
const grantInput = z.object({
  accountId: z.string().trim().toLowerCase().pipe(id),
  staffMemberId: id,
  role: z.enum(['staff', 'owner']),
});
const scheduleInput = z.object({ localDate, staffMemberId: optionalId });
const bookInput = z.object({
  serviceId: id,
  staffMemberId: id,
  startsAt: localDateTime,
  requestKey: id,
  customer: z
    .object({
      name: z.string(),
      email: optionalText.optional(),
      phone: optionalText.optional(),
    })
    .pipe(customerContactSchema),
});
const rescheduleInput = z.object({
  id,
  staffMemberId: id,
  startsAt: localDateTime,
});
const statusInput = z.object({
  id,
  status: z.enum(['cancelled', 'completed', 'no_show']),
});

function parse<T>(schema: z.ZodType<T>, input: unknown, message: string): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    throw new InputParseError(message, { cause: parsed.error });
  }
  return parsed.data;
}

function presentAppointment(appointment: ManagedAppointment) {
  return {
    id: appointment.id,
    serviceId: appointment.serviceId,
    staffMemberId: appointment.staffMemberId,
    staffName: appointment.staffName,
    serviceName: appointment.serviceName,
    customer: {
      name: appointment.customer.name,
      email: appointment.customer.email,
      phone: appointment.customer.phone,
    },
    startsAt: appointment.startsAt.toISOString(),
    endsAt: appointment.endsAt.toISOString(),
    priceMinor: appointment.priceMinor,
    currency: appointment.currency,
    durationMinutes: appointment.durationMinutes,
    status: appointment.status,
  };
}

export type StaffAppointmentView = ReturnType<typeof presentAppointment>;
export type IStaffController = ReturnType<typeof staffController>;
export type StaffSettingsView = Awaited<ReturnType<IStaffController['get']>>;

export function staffController(
  authenticationService: IAuthenticationService,
  accountsRepository: IAccountsRepository,
  business: IManageBusinessUseCase,
  appointments: IManageAppointmentsUseCase,
) {
  type Token = string | undefined;

  async function accountId(token: Token): Promise<string> {
    if (!token) throw new UnauthenticatedError();
    const { account } = await authenticationService.validateSession(token);
    return account.id;
  }

  async function appointmentAccess(token: Token) {
    return { kind: 'staff' as const, accountId: await accountId(token) };
  }

  return {
    async get(token: Token) {
      const actor = await accountId(token);
      const config = await business.get(actor);
      return {
        ...config,
        blocks: config.blocks.map((block) => ({
          id: block.id,
          staffMemberId: block.staffMemberId,
          startsAt: block.startsAt.toISOString(),
          endsAt: block.endsAt.toISOString(),
        })),
        access:
          config.role === 'owner'
            ? config.access.map((entry) => ({
                ...entry,
                isCurrentAccount: entry.accountId === actor,
              }))
            : [],
      };
    },

    async saveBusiness(token: Token, input: unknown) {
      const actor = await accountId(token);
      await business.saveBusiness(
        actor,
        parse(
          businessInput,
          input,
          'Enter a name, time zone, three-letter currency and valid booking policy.',
        ),
      );
    },

    async saveService(token: Token, input: unknown) {
      const actor = await accountId(token);
      await business.saveService(
        actor,
        parse(
          serviceInput,
          input,
          'Enter a service name, a whole price and a positive duration.',
        ),
      );
    },

    async saveStaff(token: Token, input: unknown) {
      const actor = await accountId(token);
      await business.saveStaff(
        actor,
        parse(
          staffInput,
          input,
          'Enter a staff name and choose valid services.',
        ),
      );
    },

    async replaceHours(token: Token, input: unknown) {
      const actor = await accountId(token);
      const { staffMemberId, hours } = parse(
        hoursInput,
        input,
        'Enter each working period in HH:MM format. Only an end time can be 24:00.',
      );
      await business.replaceHours(
        actor,
        staffMemberId,
        hours.map((period) => ({ ...period, staffMemberId })),
      );
    },

    async addBlock(token: Token, input: unknown) {
      const actor = await accountId(token);
      await business.addBlock(
        actor,
        parse(
          blockInput,
          input,
          'Choose who is unavailable and enter a local start and end.',
        ),
      );
    },

    async removeBlock(token: Token, input: unknown) {
      const actor = await accountId(token);
      await business.removeBlock(
        actor,
        parse(id, input, 'Choose a valid block.'),
      );
    },

    async grantAccess(token: Token, input: unknown) {
      const actor = await accountId(token);
      // Only an owner may look up the target account.
      if ((await business.get(actor)).role !== 'owner') {
        throw new AccessDeniedError();
      }
      const { accountId: targetId, ...assignment } = parse(
        grantInput,
        input,
        'Enter a valid account ID, staff member and role.',
      );
      const target = await accountsRepository.getAccountById(targetId);
      if (!target)
        throw new InputParseError(
          'No account has that ID. Ask the person to copy it from their account page.',
        );
      await business.grantAccess(actor, {
        ...assignment,
        accountId: target.id,
      });
    },

    async revokeAccess(token: Token, input: unknown) {
      const actor = await accountId(token);
      await business.revokeAccess(
        actor,
        parse(accountIdInput, input, 'Choose a valid account.'),
      );
    },

    async listSchedule(token: Token, input: unknown) {
      const actor = await accountId(token);
      const query = parse(
        scheduleInput,
        input,
        'Choose a valid day and staff member.',
      );
      const schedule = await appointments.listSchedule({
        ...query,
        accountId: actor,
      });
      return {
        timeZone: schedule.timeZone,
        appointments: schedule.appointments.map(presentAppointment),
      };
    },

    async book(token: Token, input: unknown) {
      const actor = await accountId(token);
      const booking = parse(
        bookInput,
        input,
        'Choose a service, staff member and start time. Enter the customer’s name and a valid email address or phone number.',
      );
      await appointments.book({ ...booking, mode: 'staff', accountId: actor });
    },

    async reschedule(token: Token, input: unknown) {
      const access = await appointmentAccess(token);
      await appointments.reschedule({
        ...parse(
          rescheduleInput,
          input,
          'Choose a staff member and a local start time.',
        ),
        access,
      });
    },

    async updateStatus(token: Token, input: unknown) {
      const access = await appointmentAccess(token);
      await appointments.updateStatus({
        ...parse(statusInput, input, 'Choose a valid appointment status.'),
        access,
      });
    },
  };
}
