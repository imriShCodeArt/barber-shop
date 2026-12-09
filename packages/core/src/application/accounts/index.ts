import { ValidationError } from "../../errors.js";
import type { CorePorts } from "../../ports/index.js";
import type { ApplicationBoundary } from "../types.js";

const RECOVERY_TTL_MS = 60 * 60 * 1000;

function assertLogin(login: string): string {
  const trimmed = login.trim();
  if (trimmed.length < 3 || /\s/.test(trimmed)) {
    throw new ValidationError("invalid login");
  }
  return trimmed;
}

function assertPassword(password: string): void {
  if (password.length < 8) {
    throw new ValidationError("password must be at least 8 characters");
  }
}

export function accountUseCases({ identity, clock }: Pick<CorePorts, "identity" | "clock">): Pick<
  ApplicationBoundary,
  "registerAccount" | "signIn" | "signOut" | "authenticatedIdentity" | "requestAccountRecovery" | "completeAccountRecovery"
> {
  return {
    async registerAccount(input) {
      const login = assertLogin(input.login);
      assertPassword(input.password);
      const userIdentityId = await identity.register({ login, password: input.password });
      return { userIdentityId };
    },
    async signIn(input) {
      const userIdentityId = await identity.authenticate({ login: input.login.trim(), password: input.password });
      if (!userIdentityId) {
        return undefined;
      }
      const sessionId = await identity.openSession(userIdentityId);
      return { userIdentityId, sessionId };
    },
    async signOut(input) {
      await identity.signOut(input.sessionId);
    },
    async authenticatedIdentity(sessionId) {
      return identity.resolveSession(sessionId);
    },
    async requestAccountRecovery(input) {
      const now = clock.now();
      const secret = await identity.beginAccountRecovery({
        login: input.login.trim(),
        now,
        expiresAt: new Date(now.getTime() + RECOVERY_TTL_MS),
      });
      return secret ? { secret } : undefined;
    },
    async completeAccountRecovery(input) {
      assertPassword(input.newPassword);
      const recovered = await identity.completeAccountRecovery({
        login: input.login.trim(),
        secret: input.secret,
        newPassword: input.newPassword,
        now: clock.now(),
      });
      if (!recovered) {
        throw new ValidationError("recovery rejected");
      }
    },
  };
}
