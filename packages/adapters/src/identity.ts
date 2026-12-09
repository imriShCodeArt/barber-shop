import { randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { ValidationError, type IdentityPort, type UserIdentityId } from "@barber-shop/core";
import type { Pool } from "pg";
import { generateGuestSecret, hashGuestSecret } from "./guest-secret.js";
import { createPostgresUnitOfWork, currentClient } from "./postgres/unit-of-work.js";

const scryptAsync = promisify(scrypt);

function pgCode(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "code" in error && typeof error.code === "string") {
    return error.code;
  }
  return undefined;
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${salt.toString("hex")}:${derived.toString("hex")}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex) {
    return false;
  }
  const salt = Buffer.from(saltHex, "hex");
  const expected = Buffer.from(hashHex, "hex");
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  if (derived.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(derived, expected);
}

function hashesMatch(secret: string, storedHash: string): boolean {
  const actual = Buffer.from(hashGuestSecret(secret), "hex");
  const expected = Buffer.from(storedHash, "hex");
  if (actual.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(actual, expected);
}

export class LocalIdentity implements IdentityPort {
  constructor(private readonly pool: Pool) {}

  async register(input: { login: string; password: string }): Promise<UserIdentityId> {
    if (input.password.length < 8) {
      throw new ValidationError("password must be at least 8 characters");
    }
    const id = randomUUID();
    const passwordHash = await hashPassword(input.password);
    try {
      await currentClient(this.pool).query(
        "INSERT INTO user_identities (id, login, password_hash) VALUES ($1, $2, $3)",
        [id, input.login, passwordHash],
      );
    } catch (error) {
      if (pgCode(error) === "23505") {
        throw new ValidationError("login unavailable");
      }
      throw error;
    }
    return id;
  }

  async authenticate(input: { login: string; password: string }): Promise<UserIdentityId | undefined> {
    const result = await currentClient(this.pool).query<{ id: string; password_hash: string }>(
      "SELECT id, password_hash FROM user_identities WHERE login = $1",
      [input.login],
    );
    const row = result.rows[0];
    if (!row) {
      return undefined;
    }
    const ok = await verifyPassword(input.password, row.password_hash);
    return ok ? row.id : undefined;
  }

  async exists(userIdentityId: string): Promise<boolean> {
    const result = await currentClient(this.pool).query("SELECT 1 FROM user_identities WHERE id = $1", [userIdentityId]);
    return (result.rowCount ?? 0) > 0;
  }

  async openSession(userIdentityId: string): Promise<string> {
    const id = randomUUID();
    await currentClient(this.pool).query(
      "INSERT INTO account_sessions (id, user_identity_id) VALUES ($1, $2)",
      [id, userIdentityId],
    );
    return id;
  }

  async signOut(sessionId: string): Promise<void> {
    await currentClient(this.pool).query(
      "UPDATE account_sessions SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL",
      [sessionId],
    );
  }

  async resolveSession(sessionId: string): Promise<UserIdentityId | undefined> {
    const result = await currentClient(this.pool).query<{ user_identity_id: string }>(
      "SELECT user_identity_id FROM account_sessions WHERE id = $1 AND revoked_at IS NULL",
      [sessionId],
    );
    return result.rows[0]?.user_identity_id;
  }

  private inRecoveryTransaction<T>(work: () => Promise<T>): Promise<T> {
    return currentClient(this.pool) === this.pool ? createPostgresUnitOfWork(this.pool).execute(work) : work();
  }

  async beginAccountRecovery(input: { login: string; now: Date; expiresAt: Date }): Promise<string | undefined> {
    return this.inRecoveryTransaction(async () => {
      const found = await currentClient(this.pool).query<{ id: string }>(
        "SELECT id FROM user_identities WHERE login = $1 FOR UPDATE",
        [input.login],
      );
      const userId = found.rows[0]?.id;
      if (!userId) {
        return undefined;
      }
      await currentClient(this.pool).query(
        "UPDATE account_recovery_grants SET consumed_at = $2 WHERE user_identity_id = $1 AND consumed_at IS NULL",
        [userId, input.now],
      );
      const secret = generateGuestSecret();
      await currentClient(this.pool).query(
        `INSERT INTO account_recovery_grants (id, user_identity_id, secret_hash, expires_at)
         VALUES ($1, $2, $3, $4)`,
        [randomUUID(), userId, hashGuestSecret(secret), input.expiresAt],
      );
      return secret;
    });
  }

  async completeAccountRecovery(input: {
    login: string;
    secret: string;
    newPassword: string;
    now: Date;
  }): Promise<boolean> {
    return this.inRecoveryTransaction(async () => {
      if (input.newPassword.length < 8) {
        throw new ValidationError("password must be at least 8 characters");
      }
      const found = await currentClient(this.pool).query<{ id: string }>(
        "SELECT id FROM user_identities WHERE login = $1 FOR UPDATE",
        [input.login],
      );
      const userId = found.rows[0]?.id;
      if (!userId) {
        return false;
      }
      const grants = await currentClient(this.pool).query<{ id: string; secret_hash: string }>(
        `SELECT id, secret_hash FROM account_recovery_grants
         WHERE user_identity_id = $1 AND consumed_at IS NULL AND expires_at > $2
         ORDER BY created_at DESC`,
        [userId, input.now],
      );
      const match = grants.rows.find((row) => hashesMatch(input.secret, row.secret_hash));
      if (!match) {
        return false;
      }
      const passwordHash = await hashPassword(input.newPassword);
      await currentClient(this.pool).query("UPDATE user_identities SET password_hash = $2 WHERE id = $1", [
        userId,
        passwordHash,
      ]);
      await currentClient(this.pool).query(
        "UPDATE account_recovery_grants SET consumed_at = $2 WHERE id = $1",
        [match.id, input.now],
      );
      await currentClient(this.pool).query(
        "UPDATE account_sessions SET revoked_at = $2 WHERE user_identity_id = $1 AND revoked_at IS NULL",
        [userId, input.now],
      );
      return true;
    });
  }
}
