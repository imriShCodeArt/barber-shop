import { createModule } from '@evyweb/ioctopus';

import type { DI_RETURN_TYPES } from '@/di/types';
import { AccountsRepository } from '@/src/infrastructure/repositories/accounts.repository';
import { MockAccountsRepository } from '@/src/infrastructure/repositories/accounts.repository.mock';

export function createAccountsModule() {
  const accountsModule = createModule<DI_RETURN_TYPES>();

  if (process.env.NODE_ENV === 'test') {
    accountsModule.bind('IAccountsRepository').toClass(MockAccountsRepository);
  } else {
    accountsModule
      .bind('IAccountsRepository')
      .toClass(AccountsRepository, ['Database']);
  }

  return accountsModule;
}
