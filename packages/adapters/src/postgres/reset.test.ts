import assert from "node:assert/strict";
import { test } from "node:test";
import type { Pool } from "pg";
import { isTestDatabaseName, resetPublicSchema } from "./reset.js";

test("database names must include test before a schema reset", () => {
  assert.equal(isTestDatabaseName("barber_shop_test"), true);
  assert.equal(isTestDatabaseName("Barber_Shop_Test"), true);
  assert.equal(isTestDatabaseName("barber_shop"), false);
});

test("resetPublicSchema refuses a database whose name is not a test database", async () => {
  const queries: string[] = [];
  const pool = {
    query: async (sql: string) => {
      queries.push(sql);
      if (sql.includes("current_database")) {
        return { rows: [{ name: "barber_shop" }] };
      }
      return { rows: [] };
    },
  } as unknown as Pool;
  await assert.rejects(() => resetPublicSchema(pool), /refusing to reset database "barber_shop"/);
  assert.equal(queries.some((sql) => sql.startsWith("DROP SCHEMA")), false);
});
