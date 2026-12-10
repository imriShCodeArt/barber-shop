import { SESSION_COOKIE } from '@/config';
import type { IAuthenticationService } from '@/src/application/services/authentication.service.interface';
import { UnauthenticatedError } from '@/src/entities/errors/auth';
import type { Account } from '@/src/entities/models/account';
import type { Cookie } from '@/src/entities/models/cookie';
import type { Session } from '@/src/entities/models/session';

function cookieWith(value: string, expires: Date): Cookie {
  return {
    name: SESSION_COOKIE,
    value,
    attributes: {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      path: '/',
      expires,
    },
  };
}

/** Keeps sessions in memory. The session token is used as the session id. */
export class MockAuthenticationService implements IAuthenticationService {
  sessions = new Map<string, { account: Account; session: Session }>();

  async hashPassword(password: string): Promise<string> {
    return `hashed:${password}`;
  }

  async verifyPassword(
    password: string,
    passwordHash: string,
  ): Promise<boolean> {
    return passwordHash === `hashed:${password}`;
  }

  async createSession(
    account: Account,
  ): Promise<{ session: Session; cookie: Cookie }> {
    const token = `token-${this.sessions.size + 1}`;
    const session: Session = {
      id: token,
      accountId: account.id,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    };
    this.sessions.set(token, { account, session });
    return { session, cookie: cookieWith(token, session.expiresAt) };
  }

  async validateSession(
    token: string,
  ): Promise<{ account: Account; session: Session }> {
    const found = this.sessions.get(token);
    if (!found) {
      throw new UnauthenticatedError();
    }
    return found;
  }

  async invalidateSession(
    token: string | undefined,
  ): Promise<{ blankCookie: Cookie }> {
    if (token) {
      this.sessions.delete(token);
    }
    return { blankCookie: cookieWith('', new Date(0)) };
  }
}
