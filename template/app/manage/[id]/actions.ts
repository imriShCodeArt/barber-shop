'use server';

import {
  AccessDeniedError,
  BaselineConflictError,
  NotBookableError,
  SlotUnavailableError,
} from '@clearweb/rails';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';

import { getMessages } from '@/app/_lib/i18n';
import { getLocale } from '@/app/_lib/locale';
import { SESSION_COOKIE } from '@/config';
import { getInjection } from '@/di/container';
import { UnauthenticatedError } from '@/src/entities/errors/auth';
import { InputParseError } from '@/src/entities/errors/common';
import type {
  AppointmentManagementInput,
  AppointmentRescheduleInput,
  AppointmentTimesInput,
  CustomerAppointmentView,
  ICustomerAppointmentsController,
} from '@/src/interface-adapters/controllers/booking/customer-appointments.controller';

type Failure = {
  ok: false;
  error: string;
  reason: 'denied' | 'slot' | 'changed' | 'other';
};
type Result<T> = { ok: true; value: T } | Failure;

export type AppointmentState = {
  appointment: CustomerAppointmentView;
  upcoming: boolean;
};

export type ManagementDetails = AppointmentState & {
  timeZone: string;
  firstDate: string;
  lastDate: string;
  staffMembers: { id: string; name: string }[];
};

async function run<T>(
  operation: (
    controller: ICustomerAppointmentsController,
    sessionToken: string | undefined,
  ) => Promise<T>,
): Promise<Result<T>> {
  const errors = getMessages(await getLocale()).errors;
  try {
    const sessionToken = (await cookies()).get(SESSION_COOKIE)?.value;
    const value = await operation(
      getInjection('ICustomerAppointmentsController'),
      sessionToken,
    );
    return { ok: true, value };
  } catch (error) {
    if (
      error instanceof AccessDeniedError ||
      error instanceof UnauthenticatedError
    ) {
      return {
        ok: false,
        error: errors.appointmentDenied,
        reason: 'denied',
      };
    }
    if (
      error instanceof SlotUnavailableError ||
      error instanceof NotBookableError
    ) {
      return {
        ok: false,
        error: errors.choiceUnavailable,
        reason: 'slot',
      };
    }
    if (error instanceof BaselineConflictError) {
      return {
        ok: false,
        error: errors.appointmentChanged,
        reason: 'changed',
      };
    }
    if (error instanceof InputParseError) {
      return {
        ok: false,
        error: errors.chooseValidSlot,
        reason: 'other',
      };
    }
    getInjection('ICrashReporterService').report(
      new Error('Customer appointment management action failed unexpectedly'),
    );
    return {
      ok: false,
      error: errors.unexpected,
      reason: 'other',
    };
  }
}

function state(appointment: CustomerAppointmentView): AppointmentState {
  return {
    appointment,
    // This controls what is shown, not what is allowed. Core checks every action.
    upcoming:
      appointment.status === 'confirmed' &&
      Date.parse(appointment.startsAt) > Date.now(),
  };
}

export async function getAppointmentToManage(
  input: AppointmentManagementInput,
): Promise<Result<ManagementDetails>> {
  return run(async (controller, sessionToken) => {
    const appointment = await controller.get(sessionToken, input);
    const { timeZone, firstDate, lastDate, services } = await getInjection(
      'IGetBookingOptionsController',
    )();
    return {
      ...state(appointment),
      timeZone,
      firstDate,
      lastDate,
      staffMembers:
        services.find((service) => service.id === appointment.serviceId)
          ?.staffMembers ?? [],
    };
  });
}

export async function getRescheduleTimes(
  input: AppointmentTimesInput,
): Promise<Result<string[]>> {
  return run((controller, sessionToken) =>
    controller.listRescheduleTimes(sessionToken, input),
  );
}

export async function rescheduleAppointment(
  input: AppointmentRescheduleInput,
): Promise<Result<AppointmentState>> {
  return run(async (controller, sessionToken) => {
    const appointment = await controller.reschedule(sessionToken, input);
    if (input.guestToken === undefined) {
      revalidatePath('/account');
    }
    return state(appointment);
  });
}

export async function cancelAppointment(
  input: AppointmentManagementInput,
): Promise<Result<AppointmentState>> {
  return run(async (controller, sessionToken) => {
    const appointment = await controller.cancel(sessionToken, input);
    if (input.guestToken === undefined) {
      revalidatePath('/account');
    }
    return state(appointment);
  });
}

export async function claimAppointment(
  input: AppointmentManagementInput,
): Promise<Result<AppointmentState>> {
  const errors = getMessages(await getLocale()).errors;
  try {
    const sessionToken = (await cookies()).get(SESSION_COOKIE)?.value;
    const appointment = await getInjection(
      'ICustomerAppointmentsController',
    ).claim(sessionToken, input);
    revalidatePath('/account');
    return { ok: true, value: state(appointment) };
  } catch (error) {
    if (error instanceof UnauthenticatedError) {
      return { ok: false, error: errors.sessionEnded, reason: 'denied' };
    }
    if (error instanceof AccessDeniedError) {
      return {
        ok: false,
        error: errors.visitNotSaved,
        reason: 'denied',
      };
    }
    getInjection('ICrashReporterService').report(
      new Error('Saving a guest visit failed unexpectedly'),
    );
    return { ok: false, error: errors.unexpected, reason: 'other' };
  }
}
