import type { Account } from '@/src/entities/models/account';

export interface IAccountsRepository {
  getAccountByEmail(email: string): Promise<Account | undefined>;
  getAccountById(id: string): Promise<Account | undefined>;
  /** Throws EmailTakenError when another account has the email. */
  createAccount(account: Account): Promise<Account>;
}
