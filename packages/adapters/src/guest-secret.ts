import { createHash, randomBytes } from "node:crypto";

export function generateGuestSecret(): string {
  return randomBytes(32).toString("base64url");
}

export function hashGuestSecret(secret: string): string {
  return createHash("sha256").update(secret, "utf8").digest("hex");
}
