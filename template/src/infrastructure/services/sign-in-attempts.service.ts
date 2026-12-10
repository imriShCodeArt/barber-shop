import { createHash, randomInt } from 'node:crypto';
import { eq, lt, sql } from 'drizzle-orm';

import type { Database } from '@/drizzle';
import { signInAttempts } from '@/drizzle/schema';
import type { ISignInAttemptsService } from '@/src/application/services/sign-in-attempts.service.interface';

const LIMIT = 8;
const COOLDOWN_MINUTES = 15;

const hash = (email: string) =>
  createHash('sha256').update(email, 'utf8').digest('hex');

export class SignInAttemptsService implements ISignInAttemptsService {
  constructor(private readonly db: Database) {}

  async reserve(email: string): Promise<boolean> {
    const now = sql`statement_timestamp()`;
    const expiry = sql`(${now} + ${COOLDOWN_MINUTES} * interval '1 minute')`;
    const expired = sql`${signInAttempts.expiresAt} <= ${now}`;
    // One atomic statement, including when several requests arrive together
    // or when the app is running on several hosts.
    const rows = await this.db
      .insert(signInAttempts)
      .values({ key: hash(email), count: 1, expiresAt: expiry })
      .onConflictDoUpdate({
        target: signInAttempts.key,
        set: {
          count: sql`case when ${expired} then 1 else ${signInAttempts.count} + 1 end`,
          expiresAt: sql`case when ${expired} then ${expiry} else ${signInAttempts.expiresAt} end`,
        },
        setWhere: sql`${expired} or ${signInAttempts.count} < ${LIMIT}`,
      })
      .returning({ key: signInAttempts.key });

    // Prune expired counters periodically without a separate scheduled job.
    if (randomInt(100) === 0) {
      await this.db
        .delete(signInAttempts)
        .where(lt(signInAttempts.expiresAt, now));
    }

    return rows.length === 1;
  }

  async clear(email: string): Promise<void> {
    await this.db
      .delete(signInAttempts)
      .where(eq(signInAttempts.key, hash(email)));
  }
}
