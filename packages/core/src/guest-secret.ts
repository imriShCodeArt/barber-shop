import { createHash, randomBytes } from "node:crypto";

/** Opaque high-entropy guest credential. Callers show it once; stores keep only the hash. */
export function generateGuestSecret(): string {
  return randomBytes(32).toString("base64url");
}

export function hashGuestSecret(secret: string): string {
  return createHash("sha256").update(secret, "utf8").digest("hex");
}
