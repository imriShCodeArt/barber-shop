import type { IClockService } from '../application/services/clock.service.interface.js';
import type { ITransactionManagerService } from '../application/services/transaction-manager.service.interface.js';
import type { ITransaction } from '../entities/models/transaction.interface.js';

/** Runs the callback directly. It does not undo writes when the callback throws. */
export class MockTransactionManagerService implements ITransactionManagerService {
  startTransaction<T>(callback: (tx: ITransaction) => Promise<T>): Promise<T> {
    return callback({});
  }
}

/** A clock that shows the time it was given until it is changed. */
export class MockClockService implements IClockService {
  constructor(public current: Date) {}

  now(): Date {
    return this.current;
  }
}
