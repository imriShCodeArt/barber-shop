import type { Role, Session } from "@barbershop/auth";
import { verifyPassword } from "@barbershop/auth/server";
import { getPrismaClient } from "@barbershop/database";
import { scryptSync } from "node:crypto";
import { businessProfile } from "@/config/business";

function hash(password: string, salt: string): string {
  return `scrypt$${salt}$${scryptSync(password, salt, 32).toString("base64url")}`;
}

const memoryAccounts: Array<Session & { passwordHash: string }> = [
  {
    userId: "usr_miles",
    businessId: businessProfile.id,
    email: "hello@northline.example",
    name: "יונתן אביב",
    role: "OWNER",
    passwordHash: hash("northline", "northline-owner"),
  },
  {
    userId: "usr_manager",
    businessId: businessProfile.id,
    email: "manager@northline.example",
    name: "רוני מזרחי",
    role: "ADMIN",
    passwordHash: hash("manager", "northline-manager"),
  },
  {
    userId: "usr_maya",
    businessId: businessProfile.id,
    email: "maya@northline.example",
    name: "מאיה לוי",
    role: "STAFF",
    passwordHash: hash("staff", "northline-staff"),
  },
];

export async function authenticate(email: string, password: string): Promise<Session | null> {
  const normalized = email.trim().toLowerCase();
  if (process.env.DATABASE_URL) {
    const user = await getPrismaClient().user.findFirst({
      where: { email: { equals: normalized, mode: "insensitive" } },
    });
    if (!user || !(await verifyPassword(password, user.passwordHash))) return null;
    return {
      userId: user.id,
      businessId: user.businessId,
      email: user.email,
      name: user.name,
      role: user.role as Role,
    };
  }

  const account = memoryAccounts.find((item) => item.email === normalized);
  if (!account || !(await verifyPassword(password, account.passwordHash))) return null;
  return {
    userId: account.userId,
    businessId: account.businessId,
    email: account.email,
    name: account.name,
    role: account.role,
  };
}
