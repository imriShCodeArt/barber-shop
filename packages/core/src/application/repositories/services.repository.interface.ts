import type { Service } from '../../entities/models/service.js';
import type { ITransaction } from '../../entities/models/transaction.interface.js';

export interface IServicesRepository {
  getService(id: string, tx?: ITransaction): Promise<Service | undefined>;
  /** Services that customers can book now, ordered by name. */
  listOfferedServices(tx?: ITransaction): Promise<Service[]>;
}
