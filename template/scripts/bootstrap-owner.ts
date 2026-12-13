import { z } from 'zod';
import { manageBusinessUseCase } from '@clearweb/rails';
import {
  BaselineRepository,
  BusinessRepository,
  StaffMembersRepository,
  TransactionManagerService,
} from '@clearweb/rails-postgres';
import { eq } from 'drizzle-orm';

import { db, pool } from '@/drizzle';
import { accounts } from '@/drizzle/schema';

try {
  const [accountId, name] = process.argv.slice(2);
  const parsed = z
    .object({
      accountId: z.uuid(),
      name: z.string().trim().min(1).max(200),
    })
    .safeParse({ accountId, name });
  if (!parsed.success) {
    throw new Error('Usage: npm run db:owner -- <account ID> "<staff name>"');
  }
  const [account] = await db
    .select({ id: accounts.id })
    .from(accounts)
    .where(eq(accounts.id, parsed.data.accountId));
  if (!account)
    throw new Error(
      'The owner’s account ID was not found. Copy it from the signed-in account page.',
    );

  const administration = manageBusinessUseCase(
    new BaselineRepository(db),
    new BusinessRepository(db),
    new StaffMembersRepository(db),
    new TransactionManagerService(db),
  );
  await administration.bootstrapOwner({
    accountId: account.id,
    name: parsed.data.name,
  });
  console.log(
    'The account has owner access. Open /staff/settings to set up the business.',
  );
} catch (error) {
  console.error(
    error instanceof Error ? error.message : 'Owner creation failed.',
  );
  process.exitCode = 1;
} finally {
  await pool.end();
}
