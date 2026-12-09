import { requiredDatabaseUrl } from "@barber-shop/adapters";
import { createBarberShopRuntime } from "../index.js";

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required.`);
  return value;
}

const operation = process.argv[2];
if (operation !== "setup" && operation !== "account-recovery") {
  throw new Error("Specify setup or account-recovery.");
}

const { app, pool } = createBarberShopRuntime(requiredDatabaseUrl());
try {
  if (operation === "setup") {
    const login = env("BARBER_OWNER_LOGIN");
    const password = env("BARBER_OWNER_PASSWORD");
    const name = env("BARBER_BUSINESS_NAME");
    const currency = env("BARBER_CURRENCY");
    const timeZone = env("BARBER_TIME_ZONE");
    const existing = await app.ports.identity.authenticate({ login: login.trim(), password });
    const actorIdentityId = existing ?? (await app.registerAccount({ login, password })).userIdentityId;
    const { businessId } = await app.initializeBusiness({
      actorIdentityId, name, currency, timeZone, slotIntervalMinutes: 15, bookingHorizonDays: 60,
    });
    console.log(`BARBER_BUSINESS_ID=${businessId}`);
  } else {
    // This command is for the deployment operator after independently verifying identity.
    // There is deliberately no unauthenticated route that issues recovery codes.
    const recovery = await app.requestAccountRecovery({ login: env("BARBER_RECOVERY_LOGIN") });
    if (!recovery) throw new Error("No recovery code issued.");
    console.log(`Deliver privately to the verified account owner: ${recovery.secret}`);
  }
} finally {
  await pool.end();
}
