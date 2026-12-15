import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import type { Database } from '@/drizzle';
import {
  issueOwnerPasswordSetup,
  reissueOwnerPasswordSetup,
} from '@/drizzle/owner-password-setup';
import * as schema from '@/drizzle/schema';
import { signInUseCase } from '@/src/application/use-cases/auth/sign-in.use-case';
import { setOwnerPasswordUseCase } from '@/src/application/use-cases/auth/set-owner-password.use-case';
import { signUpUseCase } from '@/src/application/use-cases/auth/sign-up.use-case';
import {
  AuthenticationError,
  EmailTakenError,
} from '@/src/entities/errors/auth';
import { AccountsRepository } from '@/src/infrastructure/repositories/accounts.repository';
import { OwnerPasswordSetupRepository } from '@/src/infrastructure/repositories/owner-password-setup.repository';
import { PresentationRepository } from '@/src/infrastructure/repositories/presentation.repository';
import { AuthenticationService } from '@/src/infrastructure/services/authentication.service';
import { SignInAttemptsService } from '@/src/infrastructure/services/sign-in-attempts.service';

const source = process.env.OWNER_SETUP_TEST_DATABASE_URL;
const email = 'owner@example.test';
const password = 'example-owner-password';
const { accounts, ownerPasswordSetup, presentation, sessions, signInAttempts } =
  schema;

describe.skipIf(!source)('initial owner password setup in PostgreSQL', () => {
  const name = `owner_setup_test_${randomUUID().replaceAll('-', '')}`;
  let admin: pg.Client | undefined;
  let pool: pg.Pool | undefined;
  let created = false;
  let db: Database;

  beforeAll(async () => {
    const url = new URL(source!);
    if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) {
      throw new Error('Owner setup tests require a local PostgreSQL server.');
    }
    url.searchParams.delete('database');
    url.pathname = '/postgres';
    admin = new pg.Client({ connectionString: url.toString() });
    await admin.connect();
    await admin.query(`CREATE DATABASE ${name}`);
    created = true;
    url.pathname = `/${name}`;
    pool = new pg.Pool({ connectionString: url.toString() });
    db = drizzle({ client: pool, schema });
    await migrate(db, {
      migrationsFolder: fileURLToPath(
        new URL('../../drizzle/migrations', import.meta.url),
      ),
    });
  });

  beforeEach(async () => {
    await db.delete(accounts);
    await db.delete(signInAttempts);
    await db.delete(presentation);
  });

  afterAll(async () => {
    try {
      await pool?.end();
      if (created) await admin?.query(`DROP DATABASE ${name}`);
    } finally {
      await admin?.end();
    }
  });

  function issue() {
    return db.transaction((tx) =>
      issueOwnerPasswordSetup(tx, ' Owner@Example.Test '),
    );
  }

  it('reserves an email without a usable password or a session, then enables normal sign-in', async () => {
    const { accountId, token } = await issue();
    const auth = new AuthenticationService(db);
    const accountsRepository = new AccountsRepository(db);
    const signIn = signInUseCase(
      accountsRepository,
      auth,
      new SignInAttemptsService(db),
    );
    const signUp = signUpUseCase(accountsRepository, auth);

    expect(await accountsRepository.getAccountByEmail(email)).toMatchObject({
      id: accountId,
    });
    const [pending] = await db.select().from(ownerPasswordSetup);
    expect(pending).toMatchObject({
      accountId,
      tokenHash: createHash('sha256').update(token).digest('hex'),
    });
    expect(pending?.tokenHash).not.toBe(token);
    await expect(signIn({ email, password })).rejects.toBeInstanceOf(
      AuthenticationError,
    );
    await expect(signUp({ email, password })).rejects.toBeInstanceOf(
      EmailTakenError,
    );

    const repository = new OwnerPasswordSetupRepository(db);
    const hashPassword = () => auth.hashPassword(password);
    expect(await repository.claim(token, hashPassword)).toBe(true);
    expect(await repository.claim(token, hashPassword)).toBe(false);
    expect(await db.select().from(sessions)).toEqual([]);
    await expect(reissueOwnerPasswordSetup(db)).rejects.toThrow(
      'There is no pending owner password setup.',
    );
    expect((await signIn({ email, password })).session.accountId).toBe(
      accountId,
    );
  });

  it('asks the owner to choose a layout after activation without storing example content', async () => {
    const { token } = await issue();
    const auth = new AuthenticationService(db);
    const saved = new PresentationRepository(db);
    const activate = setOwnerPasswordUseCase(
      new OwnerPasswordSetupRepository(db),
      auth,
      saved,
    );
    expect(await activate({ token, password })).toBe(true);
    expect(await saved.get()).toEqual({
      template: null,
      chooseOnNextSignIn: true,
    });
    expect(await activate({ token, password })).toBe(false);
    await saved.select('team-studio');
    expect(await saved.get()).toEqual({
      template: 'team-studio',
      chooseOnNextSignIn: false,
    });
    const [row] = await db.select().from(presentation);
    expect(row).toMatchObject({ template: 'team-studio' });
    expect(JSON.stringify(row)).not.toContain('Practitioner A');
  });

  it('rejects unknown and expired tokens and rotates an expired token without reassigning the owner', async () => {
    const { accountId, token } = await issue();
    const repository = new OwnerPasswordSetupRepository(db);
    const auth = new AuthenticationService(db);
    const hashPassword = vi.fn(() => auth.hashPassword(password));
    const [accountBefore] = await db.select().from(accounts);
    await db.update(ownerPasswordSetup).set({
      expiresAt: sql`clock_timestamp() - interval '1 second'`,
    });
    expect(
      await repository.claim(
        randomBytes(32).toString('base64url'),
        hashPassword,
      ),
    ).toBe(false);
    expect(await repository.claim(token, hashPassword)).toBe(false);

    const rotated = await reissueOwnerPasswordSetup(db);
    expect(rotated).not.toBe(token);
    expect(await db.select().from(accounts)).toEqual([accountBefore]);
    expect(await repository.claim(token, hashPassword)).toBe(false);
    expect(hashPassword).not.toHaveBeenCalled();
    expect(await repository.claim(rotated, hashPassword)).toBe(true);
    expect(await db.select({ id: accounts.id }).from(accounts)).toEqual([
      { id: accountId },
    ]);
  });

  it('serializes competing claims and recovery against the same pending row', async () => {
    const { token } = await issue();
    const repository = new OwnerPasswordSetupRepository(db);
    const auth = new AuthenticationService(db);
    const entered = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    const winningClaim = repository.claim(token, async () => {
      entered.resolve();
      await release.promise;
      return auth.hashPassword(password);
    });
    // Both competing operations start while the first claim is uncommitted.
    await Promise.race([entered.promise, winningClaim]);
    const losingHash = vi.fn(() => auth.hashPassword('different-password'));
    const losingClaim = repository.claim(token, losingHash);
    const recovery = expect(reissueOwnerPasswordSetup(db)).rejects.toThrow(
      'There is no pending owner password setup.',
    );
    release.resolve();
    await expect(winningClaim).resolves.toBe(true);
    await expect(losingClaim).resolves.toBe(false);
    await recovery;
    expect(losingHash).not.toHaveBeenCalled();
  });

  it('rolls back both records with the outer transaction and excludes concurrent account inserts', async () => {
    await expect(
      db.transaction(async (tx) => {
        await issueOwnerPasswordSetup(tx, email);
        await expect(
          db.transaction((other) =>
            other.execute(
              sql`LOCK TABLE ${accounts} IN ROW EXCLUSIVE MODE NOWAIT`,
            ),
          ),
        ).rejects.toMatchObject({ cause: { code: '55P03' } });
        throw new Error('Example failure setting up the business.');
      }),
    ).rejects.toThrow('Example failure setting up the business.');
    expect(await db.select().from(accounts)).toEqual([]);
    expect(await db.select().from(ownerPasswordSetup)).toEqual([]);

    const auth = new AuthenticationService(db);
    await signUpUseCase(new AccountsRepository(db), auth)({ email, password });
    await expect(issue()).rejects.toThrow(
      'Owner setup requires an empty accounts table.',
    );
    await expect(reissueOwnerPasswordSetup(db)).rejects.toThrow(
      'There is no pending owner password setup.',
    );
  });

  it('leaves the token available when saving the new password fails', async () => {
    const { token } = await issue();
    const repository = new OwnerPasswordSetupRepository(db);
    await expect(
      repository.claim(token, async () => {
        throw new Error('Example hashing failure.');
      }),
    ).rejects.toThrow('Example hashing failure.');
    const auth = new AuthenticationService(db);
    expect(
      await repository.claim(token, () => auth.hashPassword(password)),
    ).toBe(true);
  });
});
