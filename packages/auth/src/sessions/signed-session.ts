import { createHmac, timingSafeEqual } from "node:crypto";
import type { Session } from "../permissions/permissions";

interface TokenBody {
  session: Session;
  exp: string;
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function createSignedSessionCodec(secret: string) {
  if (secret.length < 16) {
    throw new Error("Session secret must be at least 16 characters.");
  }

  return {
    encode(session: Session, expiresAt: Date): string {
      const payload = Buffer.from(JSON.stringify({ session, exp: expiresAt.toISOString() })).toString(
        "base64url",
      );
      return `${payload}.${sign(payload, secret)}`;
    },
    decode(token: string): Session | null {
      const [payload, signature] = token.split(".");
      if (!payload || !signature) return null;

      const expected = sign(payload, secret);
      const actualBuffer = Buffer.from(signature);
      const expectedBuffer = Buffer.from(expected);
      if (
        actualBuffer.length !== expectedBuffer.length ||
        !timingSafeEqual(actualBuffer, expectedBuffer)
      ) {
        return null;
      }

      const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as TokenBody;
      if (Number.isNaN(Date.parse(parsed.exp)) || new Date(parsed.exp).getTime() <= Date.now()) {
        return null;
      }

      return parsed.session;
    },
  };
}
