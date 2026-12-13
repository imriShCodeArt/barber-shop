import { BusinessNotSetUpError } from '@clearweb/rails';
import { cookies } from 'next/headers';
import { cache } from 'react';

import { SESSION_COOKIE } from '@/config';
import { getInjection } from '@/di/container';
import { UnauthenticatedError } from '@/src/entities/errors/auth';
import type { BookingOptionsView } from '@/src/interface-adapters/controllers/booking/get-booking-options.controller';

export const loadBookingOptions = cache(
  async function loadBookingOptions(): Promise<BookingOptionsView | undefined> {
    try {
      return await getInjection('IGetBookingOptionsController')();
    } catch (error) {
      if (error instanceof BusinessNotSetUpError) {
        return undefined;
      }
      throw error;
    }
  },
);

export const loadAccountEmail = cache(
  async function loadAccountEmail(): Promise<string | undefined> {
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    if (!token) {
      return undefined;
    }
    try {
      return (await getInjection('IGetAccountController')(token)).email;
    } catch (error) {
      if (error instanceof UnauthenticatedError) {
        return undefined;
      }
      throw error;
    }
  },
);
