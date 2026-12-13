import { AccessDeniedError } from '@barber-shop/core';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { SESSION_COOKIE } from '@/config';
import { getInjection } from '@/di/container';
import { UnauthenticatedError } from '@/src/entities/errors/auth';

export async function staffSessionToken() {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

export async function loadStaffSettings() {
  try {
    return await getInjection('IStaffController').get(
      await staffSessionToken(),
    );
  } catch (error) {
    if (error instanceof UnauthenticatedError) redirect('/sign-in');
    if (error instanceof AccessDeniedError) return undefined;
    throw error;
  }
}
