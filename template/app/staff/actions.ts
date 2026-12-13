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
} from '@clearweb/rails';

import { getMessages } from '@/app/_lib/i18n';
import { getLocale } from '@/app/_lib/locale';
import { getInjection } from '@/di/container';
import { UnauthenticatedError } from '@/src/entities/errors/auth';
import type { IStaffController } from '@/src/interface-adapters/controllers/staff/staff.controller';

import type { StaffActionResult } from './staff-action-result';
import { staffSessionToken } from './staff-session';

async function mutate(
  successKey: keyof ReturnType<typeof getMessages>['staff']['actionSuccess'],
  invoke: (
    controller: IStaffController,
    token: string | undefined,
  ) => Promise<void>,
): Promise<StaffActionResult> {
  const locale = await getLocale();
  const m = getMessages(locale);
  const errors = m.errors;
  const success = m.staff.actionSuccess[successKey];
  try {
    await invoke(getInjection('IStaffController'), await staffSessionToken());
    return { ok: true, message: success };
  } catch (error) {
    if (error instanceof ScheduleConflictError) {
      return {
        ok: false,
        error: errors.hoursConflict,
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
      return { ok: false, error: errors.sessionEnded };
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
            ? errors.timeOverlap
            : error.reason === 'outside_hours'
              ? errors.outsideHours
              : error.reason === 'repeated_local_time'
                ? errors.ambiguousTime
                : error.reason === 'past'
                  ? errors.pastTime
                  : errors.unavailableTime,
      };
    }
    return { ok: false, error: errors.unexpected };
  }
}

export async function saveBusiness(
  _previous: StaffActionResult | undefined,
  form: FormData,
) {
  return mutate('saveBusiness', (controller, token) =>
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
  return mutate('saveService', (controller, token) =>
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
  return mutate('saveStaff', (controller, token) =>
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
  return mutate('replaceHours', (controller, token) =>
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
  return mutate('addBlock', (controller, token) =>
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
  return mutate('removeBlock', (controller, token) =>
    controller.removeBlock(token, form.get('id')),
  );
}

export async function grantAccess(
  _previous: StaffActionResult | undefined,
  form: FormData,
) {
  return mutate('grantAccess', (controller, token) =>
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
  return mutate('revokeAccess', (controller, token) =>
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
  const result = await mutate('book', (controller, token) =>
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
  return mutate('reschedule', (controller, token) =>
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
  return mutate('updateStatus', (controller, token) =>
    controller.updateStatus(token, {
      id: form.get('id'),
      status: form.get('status'),
    }),
  );
}
