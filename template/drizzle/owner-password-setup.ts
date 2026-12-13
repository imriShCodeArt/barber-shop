import { createHash, randomBytes, randomUUID } from 'node:crypto';

import { and, eq, exists, sql } from 'drizzle-orm';
import { z } from 'zod';

import type { Database } from './index';
import { accounts, ownerPasswordSetup } from './schema';

type AppTransaction = Parameters<Parameters<Database['transaction']>[0]>[0];

// The authentication service verifies only hashes with a scrypt scheme.
export const PENDING_OWNER_PASSWORD_HASH = '!owner-password-setup-pending';

export function hashOwnerPasswordSetupToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function freshToken() {
  const token = randomBytes(32).toString('base64url');
  return {
    token,
    values: {
      tokenHash: hashOwnerPasswordSetupToken(token),
      expiresAt: sql`clock_timestamp() + interval '24 hours'`,
    },
  };
}

const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(320));

/** Issue inside the same READ COMMITTED transaction that sets up the business and owner access. */
export async function issueOwnerPasswordSetup(
  tx: AppTransaction,
  email: string,
): Promise<{ accountId: string; token: string }> {
  const parsedEmail = emailSchema.safeParse(email);
  if (!parsedEmail.success) throw new Error('Enter a valid owner email.');

  // Conflicts with all INSERTs, including ordinary sign-up, and with another
  // setup command. Reads such as sign-in can continue while we hold it.
  await tx.execute(sql`LOCK TABLE ${accounts} IN SHARE ROW EXCLUSIVE MODE`);
  const [existingAccount] = await tx
    .select({ id: accounts.id })
    .from(accounts)
    .limit(1);
  if (existingAccount) {
    throw new Error('Owner setup requires an empty accounts table.');
  }

  const accountId = randomUUID();
  await tx.insert(accounts).values({
    id: accountId,
    email: parsedEmail.data,
    passwordHash: PENDING_OWNER_PASSWORD_HASH,
    createdAt: new Date(),
  });
  const { token, values } = freshToken();
  await tx.insert(ownerPasswordSetup).values({ accountId, ...values });
  return { accountId, token };
}

/** Replace the pending initial owner's link, even if it has expired. */
export async function reissueOwnerPasswordSetup(db: Database): Promise<string> {
  const { token, values } = freshToken();
  // UPDATE locks the same singleton row that activation locks and deletes.
  const [pending] = await db
    .update(ownerPasswordSetup)
    .set(values)
    .where(
      exists(
        db
          .select({ id: accounts.id })
          .from(accounts)
          .where(
            and(
              eq(accounts.id, ownerPasswordSetup.accountId),
              eq(accounts.passwordHash, PENDING_OWNER_PASSWORD_HASH),
            ),
          ),
      ),
    )
    .returning({ id: ownerPasswordSetup.id });
  if (!pending) throw new Error('There is no pending owner password setup.');
  return token;
}
