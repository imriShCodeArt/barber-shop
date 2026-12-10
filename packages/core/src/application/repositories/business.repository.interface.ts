import type { Business } from '../../entities/models/business.js';
import type { ITransaction } from '../../entities/models/transaction.interface.js';

export interface IBusinessRepository {
  /** Returns undefined until the business has been set up. */
  getBusiness(tx?: ITransaction): Promise<Business | undefined>;
}
