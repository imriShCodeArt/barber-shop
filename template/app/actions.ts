'use server';

import {
  AccessDeniedError,
  DuplicateRequestError,
  GuestBookingTokenExpiredError,
  NotBookableError,
  SlotUnavailableError,
} from '@barber-shop/core';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';

import { SESSION_COOKIE } from '@/config';
import { getInjection } from '@/di/container';
import { UnauthenticatedError } from '@/src/entities/errors/auth';
import { InputParseError } from '@/src/entities/errors/common';
import type {
  CustomerAppointmentView,
  CustomerBookingInput,
} from '@/src/interface-adapters/controllers/booking/customer-appointments.controller';

const NOT_BOOKABLE =
  'This service can no longer be booked with this staff member. Choose again.';
const UNEXPECTED = 'Something went wrong on our side. Please try again.';

export type AvailableTimesResult =
  { ok: true; times: string[] } | { ok: false; error: string };

export async function getAvailableTimes(input: {
  serviceId: string;
  staffMemberId: string;
  date: string;
}): Promise<AvailableTimesResult> {
  try {
    const getAvailableTimesController = getInjection(
      'IGetAvailableTimesController',
    );
    return { ok: true, times: await getAvailableTimesController(input) };
  } catch (error) {
    if (error instanceof InputParseError) {
      return { ok: false, error: 'Choose a valid date.' };
    }
    if (error instanceof NotBookableError) {
      return { ok: false, error: NOT_BOOKABLE };
    }
    getInjection('ICrashReporterService').report(error);
    return { ok: false, error: UNEXPECTED };
  }
}

export type BookAppointmentResult =
  | { ok: true; appointment: CustomerAppointmentView; isGuest: boolean }
  /** `timeGone` means the chosen time can no longer be booked, so the times should be loaded again. */
  | { ok: false; error: string; timeGone: boolean; renewGuestToken?: boolean };

export async function prepareGuestBooking(): Promise<string> {
  return getInjection('ICustomerAppointmentsController').issueGuestToken();
}

export async function bookAppointment(
  input: CustomerBookingInput,
): Promise<BookAppointmentResult> {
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
      return {
        ok: false,
        error: 'Your sign-in has expired. Reload the page before booking.',
        timeGone: false,
      };
    }
    if (error instanceof InputParseError) {
      return {
        ok: false,
        error: 'Enter your name and a valid email address or phone number.',
        timeGone: false,
      };
    }
    if (error instanceof SlotUnavailableError) {
      return {
        ok: false,
        error:
          error.reason === 'taken'
            ? 'Someone has just booked that time. Choose another time.'
            : 'That time can no longer be booked. Choose another time.',
        timeGone: true,
      };
    }
    if (error instanceof NotBookableError) {
      return { ok: false, error: NOT_BOOKABLE, timeGone: true };
    }
    if (error instanceof GuestBookingTokenExpiredError) {
      return {
        ok: false,
        error: 'This booking attempt expired. Submit again to continue.',
        timeGone: false,
        renewGuestToken: true,
      };
    }
    if (
      error instanceof AccessDeniedError ||
      error instanceof DuplicateRequestError
    ) {
      return {
        ok: false,
        error:
          'Could not verify this booking attempt. Check your appointments before booking again.',
        timeGone: false,
      };
    }
    // This request contains a guest secret and contact details. Do not log it.
    getInjection('ICrashReporterService').report(
      new Error('Booking action failed unexpectedly'),
    );
    return { ok: false, error: UNEXPECTED, timeGone: false };
  }
}
