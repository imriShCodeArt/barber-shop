'use server';

import {
  AccessDeniedError,
  BaselineConflictError,
  BusinessNotSetUpError,
  DuplicateRequestError,
  InputParseError,
  NotBookableError,
  ScheduleConflictError,
  SlotUnavailableError,
} from '@barber-shop/core';

import { getInjection } from '@/di/container';
import { UnauthenticatedError } from '@/src/entities/errors/auth';
import type { IStaffController } from '@/src/interface-adapters/controllers/staff/staff.controller';

import type { StaffActionResult } from './staff-action-result';
import { staffSessionToken } from './staff-session';

async function mutate(
  message: string,
  invoke: (
    controller: IStaffController,
    token: string | undefined,
  ) => Promise<void>,
): Promise<StaffActionResult> {
  try {
    await invoke(getInjection('IStaffController'), await staffSessionToken());
    return { ok: true, message };
  } catch (error) {
    if (error instanceof ScheduleConflictError) {
      return {
        ok: false,
        error: error.message,
        conflicts: error.appointments.map(
          ({ id, startsAt, staffMemberId }) => ({
            id,
            startsAt: startsAt.toISOString(),
            staffMemberId,
          }),
        ),
      };
    }
    if (error instanceof UnauthenticatedError) {
      return {
        ok: false,
        error: 'Your session has ended. Sign in again to continue.',
      };
    }
    if (
      error instanceof AccessDeniedError ||
      error instanceof BaselineConflictError ||
      error instanceof BusinessNotSetUpError ||
      error instanceof DuplicateRequestError ||
      error instanceof InputParseError ||
      error instanceof NotBookableError
    ) {
      return { ok: false, error: error.message };
    }
    if (error instanceof SlotUnavailableError) {
      return {
        ok: false,
        error:
          error.reason === 'taken'
            ? 'This time overlaps another appointment, time off or a closure.'
            : error.reason === 'outside_hours'
              ? 'The appointment would fall outside working hours or overlap a break, time off or closure.'
              : error.reason === 'repeated_local_time'
                ? 'This time is ambiguous because the clocks change. Choose a different time.'
                : error.reason === 'past'
                  ? 'Choose a time that has not passed.'
                  : 'This time is not available. Choose a different time.',
      };
    }
    return { ok: false, error: 'Something went wrong. Please try again.' };
  }
}

export async function saveBusiness(
  _previous: StaffActionResult | undefined,
  form: FormData,
) {
  return mutate('Business settings saved.', (controller, token) =>
    controller.saveBusiness(token, {
      name: form.get('name'),
      timeZone: form.get('timeZone'),
      currency: form.get('currency'),
      slotIntervalMinutes: form.get('slotIntervalMinutes'),
      bookingWindowDays: form.get('bookingWindowDays'),
    }),
  );
}

export async function saveService(
  _previous: StaffActionResult | undefined,
  form: FormData,
) {
  return mutate('Service saved.', (controller, token) =>
    controller.saveService(token, {
      id: form.get('id') ?? undefined,
      name: form.get('name'),
      priceMinor: form.get('priceMinor'),
      durationMinutes: form.get('durationMinutes'),
      offered: form.get('offered') === 'on',
    }),
  );
}

export async function saveStaff(
  _previous: StaffActionResult | undefined,
  form: FormData,
) {
  return mutate(
    'Staff details and service assignments saved.',
    (controller, token) =>
      controller.saveStaff(token, {
        id: form.get('id') ?? undefined,
        name: form.get('name'),
        active: form.get('active') === 'on',
        bookable: form.get('bookable') === 'on',
        serviceIds: form.getAll('serviceId'),
      }),
  );
}

export async function replaceHours(
  _previous: StaffActionResult | undefined,
  form: FormData,
) {
  return mutate('Weekly hours saved.', (controller, token) =>
    controller.replaceHours(token, {
      staffMemberId: form.get('staffMemberId'),
      hours: Array.from({ length: 7 }, (_, index) => {
        const weekday = index + 1;
        const starts = form.getAll(`start-${weekday}`);
        const ends = form.getAll(`end-${weekday}`);
        return Array.from(
          { length: Math.max(starts.length, ends.length) },
          (_, period) => ({
            weekday,
            startMinute: starts[period],
            endMinute: ends[period],
          }),
        );
      }).flat(),
    }),
  );
}

export async function addBlock(
  _previous: StaffActionResult | undefined,
  form: FormData,
) {
  return mutate('Time off or closure added.', (controller, token) =>
    controller.addBlock(token, {
      staffMemberId:
        form.get('staffMemberId') === '' ? null : form.get('staffMemberId'),
      startsAt: form.get('startsAt'),
      endsAt: form.get('endsAt'),
    }),
  );
}

export async function removeBlock(
  _previous: StaffActionResult | undefined,
  form: FormData,
) {
  return mutate('Time off or closure removed.', (controller, token) =>
    controller.removeBlock(token, form.get('id')),
  );
}

export async function grantAccess(
  _previous: StaffActionResult | undefined,
  form: FormData,
) {
  return mutate('Staff access saved.', (controller, token) =>
    controller.grantAccess(token, {
      accountId: form.get('accountId'),
      staffMemberId: form.get('staffMemberId'),
      role: form.get('role'),
    }),
  );
}

export async function revokeAccess(
  _previous: StaffActionResult | undefined,
  form: FormData,
) {
  return mutate('Staff access revoked.', (controller, token) =>
    controller.revokeAccess(token, form.get('accountId')),
  );
}

export async function book(
  _previous: StaffActionResult | undefined,
  form: FormData,
) {
  const requestKey = form.get('requestKey');
  const pair = form.get('serviceAndStaff');
  const [serviceId, staffMemberId] =
    typeof pair === 'string' ? pair.split(':') : [];
  const result = await mutate('Appointment booked.', (controller, token) =>
    controller.book(token, {
      serviceId,
      staffMemberId,
      startsAt: form.get('startsAt'),
      requestKey,
      customer: {
        name: form.get('name'),
        email: form.get('email'),
        phone: form.get('phone'),
      },
    }),
  );
  // Keep the key for retries, but give the next successful form submission a fresh key.
  return {
    ...result,
    requestKey:
      result.ok || typeof requestKey !== 'string'
        ? crypto.randomUUID()
        : requestKey,
  };
}

export async function reschedule(
  _previous: StaffActionResult | undefined,
  form: FormData,
) {
  return mutate('Appointment rescheduled.', (controller, token) =>
    controller.reschedule(token, {
      id: form.get('id'),
      staffMemberId: form.get('staffMemberId'),
      startsAt: form.get('startsAt'),
    }),
  );
}

export async function updateStatus(
  _previous: StaffActionResult | undefined,
  form: FormData,
) {
  return mutate('Appointment status updated.', (controller, token) =>
    controller.updateStatus(token, {
      id: form.get('id'),
      status: form.get('status'),
    }),
  );
}
