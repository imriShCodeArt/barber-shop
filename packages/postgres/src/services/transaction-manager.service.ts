import type {
  ITransaction,
  ITransactionManagerService,
} from '@barber-shop/core';

import { executor, type BookingDatabase } from '../database.js';
import { lockBookingConfiguration } from '../locks.js';

// A nested transaction is a savepoint. Track the mode inherited from the
// outermost transaction so it cannot try to upgrade a shared lock in place.
const configurationTransactions = new WeakSet<ITransaction>();

export class TransactionManagerService implements ITransactionManagerService {
  constructor(private readonly db: BookingDatabase) {}

  async startTransaction<T>(
    callback: (tx: ITransaction) => Promise<T>,
    parent?: ITransaction,
    mode?: 'configuration',
  ): Promise<T> {
    const configuration = parent
      ? configurationTransactions.has(parent)
      : mode === 'configuration';
    if (parent && mode === 'configuration' && !configuration) {
      throw new Error(
        'Cannot start a configuration savepoint in an ordinary transaction.',
      );
    }

    return executor(this.db, parent).transaction(
      async (tx) => {
        if (!parent) {
          await lockBookingConfiguration(tx, configuration);
        }
        const transaction = tx as ITransaction;
        if (configuration) {
          configurationTransactions.add(transaction);
        }
        try {
          return await callback(transaction);
        } finally {
          configurationTransactions.delete(transaction);
        }
      },
      // Queries after waiting for a lock need to see the preceding commit.
      parent ? undefined : { isolationLevel: 'read committed' },
    );
  }
}
