import { randomBytes } from "node:crypto";
import { requiredDatabaseUrl } from "@barber-shop/adapters";
import { createBarberShopRuntime } from "../index.js";
import { readPublicCatalog } from "./catalog.js";
import { createSite } from "./site.js";

const businessId = process.env["BARBER_BUSINESS_ID"];
if (!businessId) throw new Error("BARBER_BUSINESS_ID is required. Run the operator setup command first.");
const port = Number(process.env["PORT"] ?? 3000);
const host = process.env["HOST"] ?? "127.0.0.1";
const origin = process.env["BARBER_ORIGIN"] ?? `http://127.0.0.1:${port}`;
const configuredKey = process.env["BARBER_SIGNING_KEY"];
if (!configuredKey && (host !== "127.0.0.1" || origin.startsWith("https:"))) {
  throw new Error("BARBER_SIGNING_KEY is required for a non-local instance.");
}
const signingKey = configuredKey ? Buffer.from(configuredKey, "base64url") : randomBytes(32);
const runtime = createBarberShopRuntime(requiredDatabaseUrl());
try {
  const server = await createSite({
    app: runtime.app,
    businessId,
    origin,
    signingKey,
    catalog: () => readPublicCatalog(runtime.pool, businessId),
  });
  server.once("error", () => {
    console.error("Could not start the barber shop HTTP server.");
    void runtime.pool.end().finally(() => { process.exitCode = 1; });
  });
  server.listen(port, host, () => console.log(`Barber shop is available at ${origin}`));
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => server.close(() => void runtime.pool.end()));
  }
} catch (error) {
  await runtime.pool.end();
  throw error;
}
