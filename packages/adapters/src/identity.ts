import { randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { IdentityPort, UserIdentityId } from "@barber-shop/core";
import type { Pool } from "pg";
import { currentClient } from "./postgres/unit-of-work.js";

const scryptAsync = promisify(scrypt);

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

export class LocalIdentity implements IdentityPort {
  constructor(private readonly pool: Pool) {}

  async register(input: { login: string; password: string }): Promise<UserIdentityId> {
    const id = randomUUID();
    const passwordHash = await hashPassword(input.password);
    await currentClient(this.pool).query(
      "INSERT INTO user_identities (id, login, password_hash) VALUES ($1, $2, $3)",
      [id, input.login, passwordHash],
    );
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
}
