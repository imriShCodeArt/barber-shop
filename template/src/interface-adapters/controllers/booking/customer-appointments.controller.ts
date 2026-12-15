import {
  AccessDeniedError,
  customerContactSchema,
  InputParseError,
  type AppointmentAccess,
  type IManageAppointmentsUseCase,
  type ManagedAppointment,
} from '@clearweb/rails';
import { z } from 'zod';

import type { IAuthenticationService } from '@/src/application/services/authentication.service.interface';
import { UnauthenticatedError } from '@/src/entities/errors/auth';

const guestTokenSchema = z.string().regex(/^[0-9a-f]{64}$/);
const optionalContactField = z
  .string()
  .trim()
  .transform((value) => value || undefined)
  .optional();

const bookingSchema = z.object({
  serviceId: z.uuid(),
  staffMemberId: z.uuid(),
  startsAt: z.iso.datetime(),
  requestKey: z.uuid(),
  name: z.string(),
  email: optionalContactField,
  phone: optionalContactField,
});

const managementSchema = z.object({
  id: z.uuid(),
  guestToken: guestTokenSchema.optional(),
});

const timesSchema = z.object({
  staffMemberId: z.uuid(),
  localDate: z.iso.date(),
});

const rescheduleSchema = z.object({
  staffMemberId: z.uuid(),
  startsAt: z.iso.datetime(),
});

export type CustomerBookingInput = z.input<typeof bookingSchema> & {
  guestToken?: string;
};
export type AppointmentManagementInput = z.input<typeof managementSchema>;
export type AppointmentTimesInput = AppointmentManagementInput &
  z.input<typeof timesSchema>;
export type AppointmentRescheduleInput = AppointmentManagementInput &
  z.input<typeof rescheduleSchema>;

function presenter(appointment: ManagedAppointment) {
  return {
    id: appointment.id,
    serviceId: appointment.serviceId,
    serviceName: appointment.serviceName,
    staffMemberId: appointment.staffMemberId,
    staffName: appointment.staffName,
    startsAt: appointment.startsAt.toISOString(),
    endsAt: appointment.endsAt.toISOString(),
    durationMinutes: appointment.durationMinutes,
    priceMinor: appointment.priceMinor,
    currency: appointment.currency,
    status: appointment.status,
  };
}

export type CustomerAppointmentView = ReturnType<typeof presenter>;
export type ICustomerAppointmentsController = ReturnType<
  typeof customerAppointmentsController
>;

/** Adapts the customer UI to core without accepting an account ID or staff role from the browser. */
export function customerAppointmentsController(
  authenticationService: IAuthenticationService,
  appointments: IManageAppointmentsUseCase,
) {
  async function requireAccount(sessionToken: string | undefined) {
    if (!sessionToken) {
      throw new UnauthenticatedError();
    }
    return (await authenticationService.validateSession(sessionToken)).account;
  }

  async function managementRequest(
    sessionToken: string | undefined,
    input: AppointmentManagementInput,
  ): Promise<{ access: AppointmentAccess; id: string }> {
    const parsed = managementSchema.safeParse(input);
    if (!parsed.success) {
      throw new AccessDeniedError();
    }
    const { guestToken, id } = parsed.data;
    // A private link grants access to one appointment, even if its holder is signed in.
    // Never fall back to an account if the caller supplied a bad guest token.
    const access: AppointmentAccess = guestToken
      ? { kind: 'guest', token: guestToken }
      : {
          kind: 'customer',
          accountId: (await requireAccount(sessionToken)).id,
        };
    return { access, id };
  }

  return {
    issueGuestToken: () => appointments.issueGuestToken(),

    async book(sessionToken: string | undefined, input: CustomerBookingInput) {
      const parsed = bookingSchema.safeParse(input);
      if (!parsed.success) {
        throw new InputParseError('Invalid booking request');
      }
      const { name, email, phone, ...booking } = parsed.data;
      const customer = customerContactSchema.safeParse({ name, email, phone });
      if (!customer.success) {
        throw new InputParseError('Invalid booking contact');
      }
      const request = { ...booking, customer: customer.data };

      const account = await requireAccount(sessionToken).catch(
        (error: unknown) => {
          if (error instanceof UnauthenticatedError) {
            return undefined;
          }
          throw error;
        },
      );
      if (account) {
        const appointment = await appointments.book({
          ...request,
          mode: 'customer',
          accountId: account.id,
        });
        return { appointment: presenter(appointment), isGuest: false };
      }

      if (input.guestToken === undefined) {
        // The form was opened while signed in but that session has ended.
        throw new UnauthenticatedError();
      }
      const guestToken = guestTokenSchema.safeParse(input.guestToken);
      if (!guestToken.success) {
        throw new InputParseError('Invalid guest booking request');
      }
      const appointment = await appointments.book({
        ...request,
        mode: 'guest',
        guestToken: guestToken.data,
      });
      return { appointment: presenter(appointment), isGuest: true };
    },

    async listMine(sessionToken: string | undefined) {
      const account = await requireAccount(sessionToken);
      return {
        accountId: account.id,
        email: account.email,
        appointments: (await appointments.listMine(account.id)).map(presenter),
      };
    },

    async get(
      sessionToken: string | undefined,
      input: AppointmentManagementInput,
    ) {
      return presenter(
        await appointments.get(await managementRequest(sessionToken, input)),
      );
    },

    async listRescheduleTimes(
      sessionToken: string | undefined,
      input: AppointmentTimesInput,
    ) {
      const appointment = await managementRequest(sessionToken, input);
      const parsed = timesSchema.safeParse(input);
      if (!parsed.success) {
        throw new InputParseError('Invalid rescheduling date or staff member');
      }
      return (
        await appointments.listRescheduleTimes({
          ...appointment,
          ...parsed.data,
        })
      ).map((time) => time.toISOString());
    },

    async reschedule(
      sessionToken: string | undefined,
      input: AppointmentRescheduleInput,
    ) {
      const appointment = await managementRequest(sessionToken, input);
      const parsed = rescheduleSchema.safeParse(input);
      if (!parsed.success) {
        throw new InputParseError('Invalid rescheduling time or staff member');
      }
      return presenter(
        await appointments.reschedule({ ...appointment, ...parsed.data }),
      );
    },

    async cancel(
      sessionToken: string | undefined,
      input: AppointmentManagementInput,
    ) {
      return presenter(
        await appointments.updateStatus({
          ...(await managementRequest(sessionToken, input)),
          status: 'cancelled',
        }),
      );
    },

    async claim(
      sessionToken: string | undefined,
      input: AppointmentManagementInput,
    ) {
      const account = await requireAccount(sessionToken);
      const parsed = managementSchema.safeParse(input);
      if (!parsed.success || parsed.data.guestToken === undefined) {
        throw new AccessDeniedError();
      }
      return presenter(
        await appointments.claimGuestAppointment({
          accountId: account.id,
          id: parsed.data.id,
          guestToken: parsed.data.guestToken,
        }),
      );
    },
  };
}
