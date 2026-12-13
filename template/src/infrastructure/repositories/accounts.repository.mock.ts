import type { IAccountsRepository } from '@/src/application/repositories/accounts.repository.interface';
import { EmailTakenError } from '@/src/entities/errors/auth';
import type { Account } from '@/src/entities/models/account';

export class MockAccountsRepository implements IAccountsRepository {
  accounts: Account[] = [];

  async getAccountByEmail(email: string): Promise<Account | undefined> {
    return this.accounts.find((account) => account.email === email);
  }

  async getAccountById(id: string): Promise<Account | undefined> {
    return this.accounts.find((account) => account.id === id);
  }

  async createAccount(account: Account): Promise<Account> {
    if (await this.getAccountByEmail(account.email)) {
      throw new EmailTakenError();
    }
    this.accounts.push(account);
    return account;
  }
}
