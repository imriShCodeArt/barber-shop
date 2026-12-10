import type { ITransaction } from '../../entities/models/transaction.interface.js';

export interface ITransactionManagerService {
  /**
   * Runs the callback in one database transaction. Everything it writes is
   * saved together, or nothing is saved if it throws.
   */
  startTransaction<T>(
    callback: (tx: ITransaction) => Promise<T>,
    parent?: ITransaction,
    /** Configuration and access changes must exclude concurrent booking writes. */
    mode?: 'configuration',
  ): Promise<T>;
}
