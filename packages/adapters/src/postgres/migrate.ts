import fs from "node:fs/promises";
import path from "node:path";
import type { Pool } from "pg";
import { migrationsDir } from "./paths.js";

const MIGRATE_LOCK = 21433401;

export async function migrate(pool: Pool): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("SELECT pg_advisory_lock($1)", [MIGRATE_LOCK]);
    try {
      await client.query(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
          id text PRIMARY KEY,
          applied_at timestamptz NOT NULL DEFAULT now()
        )
      `);

      const entries = await fs.readdir(migrationsDir);
      const files = entries.filter((name) => name.endsWith(".sql")).sort();

      for (const file of files) {
        const id = file.replace(/\.sql$/u, "");
        const applied = await client.query("SELECT 1 FROM schema_migrations WHERE id = $1", [id]);
        if ((applied.rowCount ?? 0) > 0) {
          continue;
        }

        const sql = await fs.readFile(path.join(migrationsDir, file), "utf8");
        try {
          await client.query("BEGIN");
          await client.query(sql);
          await client.query("INSERT INTO schema_migrations (id) VALUES ($1)", [id]);
          await client.query("COMMIT");
        } catch (error) {
          await client.query("ROLLBACK");
          throw error;
        }
      }
    } finally {
      await client.query("SELECT pg_advisory_unlock($1)", [MIGRATE_LOCK]);
    }
  } finally {
    client.release();
  }
}
