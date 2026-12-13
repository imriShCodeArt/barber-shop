import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

import { eq } from 'drizzle-orm';

import { SESSION_COOKIE, SESSION_DAYS } from '@/config';
import type { Database } from '@/drizzle';
import { accounts, sessions } from '@/drizzle/schema';
import type { IAuthenticationService } from '@/src/application/services/authentication.service.interface';
import { UnauthenticatedError } from '@/src/entities/errors/auth';
import type { Account } from '@/src/entities/models/account';
import type { Cookie } from '@/src/entities/models/cookie';
import type { Session } from '@/src/entities/models/session';

// scrypt settings for new passwords. Each stored hash records the settings it
// was made with, so these can be raised later without breaking old passwords.
const SCRYPT = { N: 2 ** 15, r: 8, p: 3 };
const KEY_BYTES = 32;
const MAX_MEMORY = 128 * 1024 * 1024;

function derive(
  password: string,
  salt: Buffer,
  settings: { N: number; r: number; p: number },
  keyBytes: number,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password.normalize('NFKC'),
      salt,
      keyBytes,
      { ...settings, maxmem: MAX_MEMORY },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
}

/** The session id that belongs to a token. Only the id is stored. */
function sessionIdOf(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function cookieWith(value: string, expires: Date): Cookie {
  return {
    name: SESSION_COOKIE,
    value,
    attributes: {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      expires,
    },
  };
}

export class AuthenticationService implements IAuthenticationService {
  constructor(private readonly db: Database) {}

  async hashPassword(password: string): Promise<string> {
    const salt = randomBytes(16);
    const key = await derive(password, salt, SCRYPT, KEY_BYTES);
    return [
      'scrypt',
      SCRYPT.N,
      SCRYPT.r,
      SCRYPT.p,
      salt.toString('base64url'),
      key.toString('base64url'),
    ].join('$');
  }

  async verifyPassword(
    password: string,
    passwordHash: string,
  ): Promise<boolean> {
    const [scheme, N, r, p, salt, key] = passwordHash.split('$');
    if (scheme !== 'scrypt' || !N || !r || !p || !salt || !key) {
      // An unclaimed owner account has no usable password. Keep the work
      // comparable to an ordinary failed sign-in for that email.
      await this.hashPassword(password);
      return false;
    }
    const expected = Buffer.from(key, 'base64url');
    const actual = await derive(
      password,
      Buffer.from(salt, 'base64url'),
      { N: Number(N), r: Number(r), p: Number(p) },
      expected.length,
    );
    return timingSafeEqual(actual, expected);
  }

  async createSession(
    account: Account,
  ): Promise<{ session: Session; cookie: Cookie }> {
    const token = randomBytes(32).toString('base64url');
    const session: Session = {
      id: sessionIdOf(token),
      accountId: account.id,
      expiresAt: new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000),
    };
    await this.db.insert(sessions).values(session);
    return { session, cookie: cookieWith(token, session.expiresAt) };
  }

  async validateSession(
    token: string,
  ): Promise<{ account: Account; session: Session }> {
    const [found] = await this.db
      .select({ session: sessions, account: accounts })
      .from(sessions)
      .innerJoin(accounts, eq(sessions.accountId, accounts.id))
      .where(eq(sessions.id, sessionIdOf(token)));
    if (!found) {
      throw new UnauthenticatedError();
    }
    if (found.session.expiresAt <= new Date()) {
      await this.db.delete(sessions).where(eq(sessions.id, found.session.id));
      throw new UnauthenticatedError();
    }
    return found;
  }

  async invalidateSession(
    token: string | undefined,
  ): Promise<{ blankCookie: Cookie }> {
    if (token) {
      await this.db.delete(sessions).where(eq(sessions.id, sessionIdOf(token)));
    }
    return { blankCookie: cookieWith('', new Date(0)) };
  }
}
