import { createContainer } from '@evyweb/ioctopus';

import { createAccountsModule } from '@/di/modules/accounts.module';
import { createAuthenticationModule } from '@/di/modules/authentication.module';
import { createBookingModule } from '@/di/modules/booking.module';
import { createDatabaseModule } from '@/di/modules/database.module';
import { createMonitoringModule } from '@/di/modules/monitoring.module';
import { createPresentationModule } from '@/di/modules/presentation.module';
import type { DI_RETURN_TYPES } from '@/di/types';

const ApplicationContainer = createContainer<DI_RETURN_TYPES>();

ApplicationContainer.load(Symbol('MonitoringModule'), createMonitoringModule());
ApplicationContainer.load(Symbol('DatabaseModule'), createDatabaseModule());
ApplicationContainer.load(Symbol('AccountsModule'), createAccountsModule());
ApplicationContainer.load(
  Symbol('AuthenticationModule'),
  createAuthenticationModule(),
);
ApplicationContainer.load(Symbol('BookingModule'), createBookingModule());
ApplicationContainer.load(
  Symbol('PresentationModule'),
  createPresentationModule(),
);

/** Returns the implementation bound to a name in di/types.ts. */
export function getInjection<K extends keyof DI_RETURN_TYPES>(
  key: K,
): DI_RETURN_TYPES[K] {
  return ApplicationContainer.get<never, K>(key);
}
