import type { Account } from '@/src/entities/models/account';
import type { Cookie } from '@/src/entities/models/cookie';
import type { Session } from '@/src/entities/models/session';

export interface IAuthenticationService {
  hashPassword(password: string): Promise<string>;
  verifyPassword(password: string, passwordHash: string): Promise<boolean>;
  createSession(
    account: Account,
  ): Promise<{ session: Session; cookie: Cookie }>;
  /** Throws UnauthenticatedError when the token has no session that is still valid. */
  validateSession(
    token: string,
  ): Promise<{ account: Account; session: Session }>;
  /** Ends the session, if there is one, and returns a cookie that clears the browser's copy. */
  invalidateSession(
    token: string | undefined,
  ): Promise<{ blankCookie: Cookie }>;
}
