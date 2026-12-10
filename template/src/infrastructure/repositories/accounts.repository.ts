import { eq } from 'drizzle-orm';

import type { Database } from '@/drizzle';
import { accounts } from '@/drizzle/schema';
import type { IAccountsRepository } from '@/src/application/repositories/accounts.repository.interface';
import { EmailTakenError } from '@/src/entities/errors/auth';
import type { Account } from '@/src/entities/models/account';

/** Whether a database error, or one of its causes, reports this broken constraint. */
function brokeConstraint(error: unknown, constraint: string): boolean {
  for (let current = error; current instanceof Error; current = current.cause) {
    if ('constraint' in current && current.constraint === constraint) {
      return true;
    }
  }
  return false;
}

export class AccountsRepository implements IAccountsRepository {
  constructor(private readonly db: Database) {}

  async getAccountByEmail(email: string): Promise<Account | undefined> {
    const [account] = await this.db
      .select()
      .from(accounts)
      .where(eq(accounts.email, email));
    return account;
  }

  async getAccountById(id: string): Promise<Account | undefined> {
    const [account] = await this.db
      .select()
      .from(accounts)
      .where(eq(accounts.id, id));
    return account;
  }

  async createAccount(account: Account): Promise<Account> {
    try {
      const [created] = await this.db
        .insert(accounts)
        .values(account)
        .returning();
      if (!created) {
        throw new Error('The account was not saved');
      }
      return created;
    } catch (error) {
      if (brokeConstraint(error, 'accounts_email_unique')) {
        throw new EmailTakenError(undefined, { cause: error });
      }
      throw error;
    }
  }
}
