'use server';

import {
  AccessDeniedError,
  DuplicateRequestError,
  GuestBookingTokenExpiredError,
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
  CustomerAppointmentView,
  CustomerBookingInput,
} from '@/src/interface-adapters/controllers/booking/customer-appointments.controller';

export type AvailableTimesResult =
  { ok: true; times: string[] } | { ok: false; error: string };

export async function getAvailableTimes(input: {
  serviceId: string;
  staffMemberId: string;
  date: string;
}): Promise<AvailableTimesResult> {
  const errors = getMessages(await getLocale()).errors;
  try {
    const getAvailableTimesController = getInjection(
      'IGetAvailableTimesController',
    );
    return { ok: true, times: await getAvailableTimesController(input) };
  } catch (error) {
    if (error instanceof InputParseError) {
      return { ok: false, error: errors.validDate };
    }
    if (error instanceof NotBookableError) {
      return { ok: false, error: errors.notBookable };
    }
    getInjection('ICrashReporterService').report(error);
    return { ok: false, error: errors.unexpected };
  }
}

export type BookAppointmentResult =
  | { ok: true; appointment: CustomerAppointmentView; isGuest: boolean }
  /** `timeGone` means the chosen time can no longer be booked. */
  | { ok: false; error: string; timeGone: boolean; renewGuestToken?: boolean };

export async function prepareGuestBooking(): Promise<string> {
  return getInjection('ICustomerAppointmentsController').issueGuestToken();
}

export async function bookAppointment(
  input: CustomerBookingInput,
): Promise<BookAppointmentResult> {
  const errors = getMessages(await getLocale()).errors;
  try {
    const sessionToken = (await cookies()).get(SESSION_COOKIE)?.value;
    const result = await getInjection('ICustomerAppointmentsController').book(
      sessionToken,
      input,
    );
    if (!result.isGuest) {
      revalidatePath('/account');
    }
    return { ok: true, ...result };
  } catch (error) {
    if (error instanceof UnauthenticatedError) {
      return { ok: false, error: errors.signInExpired, timeGone: false };
    }
    if (error instanceof InputParseError) {
      return { ok: false, error: errors.contactRequired, timeGone: false };
    }
    if (error instanceof SlotUnavailableError) {
      return {
        ok: false,
        error:
          error.reason === 'taken' ? errors.slotTaken : errors.slotUnavailable,
        timeGone: true,
      };
    }
    if (error instanceof NotBookableError) {
      return { ok: false, error: errors.notBookable, timeGone: true };
    }
    if (error instanceof GuestBookingTokenExpiredError) {
      return {
        ok: false,
        error: errors.tokenExpired,
        timeGone: false,
        renewGuestToken: true,
      };
    }
    if (
      error instanceof AccessDeniedError ||
      error instanceof DuplicateRequestError
    ) {
      return { ok: false, error: errors.duplicateBooking, timeGone: false };
    }
    getInjection('ICrashReporterService').report(
      new Error('Booking action failed unexpectedly'),
    );
    return { ok: false, error: errors.unexpected, timeGone: false };
  }
}
