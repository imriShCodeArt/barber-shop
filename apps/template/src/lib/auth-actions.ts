"use server";

import { redirect } from "next/navigation";
import { authenticate } from "./accounts";
import { clearSession, setSession } from "./session";

export async function login(formData: FormData): Promise<void> {
  const session = await authenticate(String(formData.get("email") ?? ""), String(formData.get("password") ?? ""));
  if (!session) redirect("/login?error=1");
  await setSession(session);
  redirect("/admin");
}

export async function logout(): Promise<void> {
  await clearSession();
  redirect("/login");
}
