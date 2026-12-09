import type { Pool } from "pg";

/** True when a database name is safe to wipe or to use as a disposable test schema host. */
export function isTestDatabaseName(name: string): boolean {
  return name.toLowerCase().includes("test");
}

export async function assertTestDatabase(pool: Pool): Promise<void> {
  const result = await pool.query<{ name: string }>("SELECT current_database() AS name");
  const name = result.rows[0]?.name ?? "";
  if (!isTestDatabaseName(name)) {
    throw new Error(`refusing to reset database "${name}" because its name does not include "test"`);
  }
}

export async function resetPublicSchema(pool: Pool): Promise<void> {
  await assertTestDatabase(pool);
  await pool.query("DROP SCHEMA public CASCADE");
  await pool.query("CREATE SCHEMA public");
  await pool.query("GRANT ALL ON SCHEMA public TO CURRENT_USER");
}
