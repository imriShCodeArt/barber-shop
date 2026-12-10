import type {
  ITransaction,
  ITransactionManagerService,
} from '@barber-shop/core';

import { executor, type BookingDatabase } from '../database.js';

export class TransactionManagerService implements ITransactionManagerService {
  constructor(private readonly db: BookingDatabase) {}

  startTransaction<T>(
    callback: (tx: ITransaction) => Promise<T>,
    parent?: ITransaction,
  ): Promise<T> {
    return executor(this.db, parent).transaction((tx) =>
      callback(tx as ITransaction),
    );
  }
}
