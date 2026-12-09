import { randomBytes } from "node:crypto";
import { Pool } from "pg";
import { assertTestDatabase } from "./reset.js";

export function testDatabaseUrl(): string | undefined {
  const url = process.env["TEST_DATABASE_URL"];
  if (process.env["CI"] && !url) {
    throw new Error("TEST_DATABASE_URL is required in CI");
  }
  return url;
}

export type IsolatedSchema = {
  pool: Pool;
  schema: string;
  close: () => Promise<void>;
};

/**
 * A private schema on the test database. Each connection searches that schema first,
 * so files can migrate and run together without dropping `public`.
 */
export async function openTestSchema(databaseUrl: string): Promise<IsolatedSchema> {
  const schema = `t_${randomBytes(8).toString("hex")}`;
  const admin = new Pool({ connectionString: databaseUrl });
  try {
    await assertTestDatabase(admin);
    await admin.query(`CREATE SCHEMA ${schema}`);
  } finally {
    await admin.end();
  }

  const pool = new Pool({
    connectionString: databaseUrl,
    options: `-c search_path=${schema},public`,
  });

  return {
    pool,
    schema,
    close: async () => {
      await pool.end();
      const cleanup = new Pool({ connectionString: databaseUrl });
      try {
        await assertTestDatabase(cleanup);
        await cleanup.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
      } finally {
        await cleanup.end();
      }
    },
  };
}
