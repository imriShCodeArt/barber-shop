'use server';

import { NotBookableError, SlotUnavailableError } from '@barber-shop/core';

import { getInjection } from '@/di/container';
import { InputParseError } from '@/src/entities/errors/common';
import type { BookedAppointmentView } from '@/src/interface-adapters/controllers/booking/book-appointment.controller';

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
  | { ok: true; appointment: BookedAppointmentView }
  /** `timeGone` means the chosen time can no longer be booked, so the times should be loaded again. */
  | { ok: false; error: string; timeGone: boolean };

export async function bookAppointment(input: {
  serviceId: string;
  staffMemberId: string;
  startsAt: string;
  name: string;
  email: string;
  phone: string;
  requestKey: string;
}): Promise<BookAppointmentResult> {
  try {
    const bookAppointmentController = getInjection(
      'IBookAppointmentController',
    );
    return { ok: true, appointment: await bookAppointmentController(input) };
  } catch (error) {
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
    getInjection('ICrashReporterService').report(error);
    return { ok: false, error: UNEXPECTED, timeGone: false };
  }
}
