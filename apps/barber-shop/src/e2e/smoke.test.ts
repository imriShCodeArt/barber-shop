import assert from "node:assert/strict";
import { after, test } from "node:test";
import { loadSyntheticFixtures, migrate, openTestSchema, testDatabaseUrl } from "@barber-shop/adapters";
import { createBarberShopRuntime } from "../index.js";

const databaseUrl = testDatabaseUrl();
const skip = !databaseUrl;
const opened = databaseUrl ? await openTestSchema(databaseUrl) : undefined;
const runtime = databaseUrl && opened ? createBarberShopRuntime(databaseUrl, { pool: opened.pool }) : undefined;

after(async () => {
  await opened?.close();
});

test("end-to-end entry migrates, loads fixtures and reads through the app runtime", { skip }, async () => {
  assert.ok(runtime);
  await migrate(runtime.pool);
  await loadSyntheticFixtures(runtime.pool);
  const now = runtime.app.ports.clock.now();
  assert.ok(now instanceof Date);
  const result = await runtime.pool.query("SELECT name FROM businesses");
  assert.equal(result.rows[0]?.["name"], "Example Cuts");
});
