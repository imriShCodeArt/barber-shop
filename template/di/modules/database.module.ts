import { MockTransactionManagerService } from '@barber-shop/core/testing';
import { TransactionManagerService } from '@barber-shop/postgres';
import { createModule } from '@evyweb/ioctopus';

import type { DI_RETURN_TYPES } from '@/di/types';
import { db } from '@/drizzle';

export function createDatabaseModule() {
  const databaseModule = createModule<DI_RETURN_TYPES>();

  if (process.env.NODE_ENV === 'test') {
    databaseModule
      .bind('ITransactionManagerService')
      .toClass(MockTransactionManagerService);
  } else {
    databaseModule.bind('Database').toValue(db);
    databaseModule
      .bind('ITransactionManagerService')
      .toClass(TransactionManagerService, ['Database']);
  }

  return databaseModule;
}
