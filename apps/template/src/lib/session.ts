import type { Session } from "@barbershop/auth";
import { createSignedSessionCodec } from "@barbershop/auth/server";
import { cookies } from "next/headers";

const cookieName = "barbershop_session";
const secret = process.env.SESSION_SECRET ?? "northline-dev-session-secret";

function codec() {
  return createSignedSessionCodec(secret);
}

export async function getSession(): Promise<Session | null> {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (!token) return null;
  try {
    return codec().decode(token);
  } catch {
    return null;
  }
}

export async function setSession(session: Session): Promise<void> {
  const token = codec().encode(session, new Date(Date.now() + 12 * 24 * 60 * 60 * 1000));
  const jar = await cookies();
  jar.set(cookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 12 * 24 * 60 * 60,
  });
}

export async function clearSession(): Promise<void> {
  const jar = await cookies();
  jar.delete(cookieName);
}
