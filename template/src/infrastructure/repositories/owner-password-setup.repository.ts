import { and, eq, gt, sql } from 'drizzle-orm';

import type { Database } from '@/drizzle';
import {
  hashOwnerPasswordSetupToken,
  PENDING_OWNER_PASSWORD_HASH,
} from '@/drizzle/owner-password-setup';
import { accounts, ownerPasswordSetup } from '@/drizzle/schema';
import type { IOwnerPasswordSetupRepository } from '@/src/application/repositories/owner-password-setup.repository.interface';

export class OwnerPasswordSetupRepository implements IOwnerPasswordSetupRepository {
  constructor(private readonly db: Database) {}

  async claim(
    token: string,
    hashPassword: () => Promise<string>,
  ): Promise<boolean> {
    const tokenHash = hashOwnerPasswordSetupToken(token);
    return this.db.transaction(async (tx) => {
      // Reissues and other claims write this same row. Check expiry after
      // acquiring the lock, so waiting for it can't make an old link valid.
      const [pending] = await tx
        .select({ id: ownerPasswordSetup.id })
        .from(ownerPasswordSetup)
        .where(eq(ownerPasswordSetup.tokenHash, tokenHash))
        .for('update');
      if (!pending) return false;

      const [claimed] = await tx
        .delete(ownerPasswordSetup)
        .where(
          and(
            eq(ownerPasswordSetup.id, pending.id),
            gt(ownerPasswordSetup.expiresAt, sql`clock_timestamp()`),
          ),
        )
        .returning({ accountId: ownerPasswordSetup.accountId });
      if (!claimed) return false;

      const [account] = await tx
        .update(accounts)
        .set({ passwordHash: await hashPassword() })
        .where(
          and(
            eq(accounts.id, claimed.accountId),
            eq(accounts.passwordHash, PENDING_OWNER_PASSWORD_HASH),
          ),
        )
        .returning({ id: accounts.id });
      if (!account) throw new Error('Pending owner account is not available.');
      return true;
    });
  }
}
