import assert from "node:assert/strict";
import { after, test } from "node:test";
import {
  loadSyntheticFixtures,
  migrate,
  resetPublicSchema,
} from "@barber-shop/adapters";
import { createBarberShopRuntime } from "../index.js";

const databaseUrl = process.env["TEST_DATABASE_URL"];
const skip = !databaseUrl;
const runtime = databaseUrl ? createBarberShopRuntime(databaseUrl) : undefined;

after(async () => {
  await runtime?.pool.end();
});

test("end-to-end entry migrates, loads fixtures and reads through the app runtime", { skip }, async () => {
  assert.ok(runtime);
  await resetPublicSchema(runtime.pool);
  await migrate(runtime.pool);
  await loadSyntheticFixtures(runtime.pool);
  const now = runtime.app.ports.clock.now();
  assert.ok(now instanceof Date);
  const result = await runtime.pool.query("SELECT name FROM businesses");
  assert.equal(result.rows[0]?.["name"], "Example Cuts");
});
