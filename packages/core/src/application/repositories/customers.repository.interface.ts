import type { Customer } from '../../entities/models/customer.js';
import type { ITransaction } from '../../entities/models/transaction.interface.js';

export interface ICustomersRepository {
  createCustomer(customer: Customer, tx?: ITransaction): Promise<Customer>;
  deleteCustomer(id: string, tx?: ITransaction): Promise<void>;
}
