import fs from "node:fs/promises";
import path from "node:path";
import type { Pool } from "pg";
import { fixturesDir } from "./paths.js";

export async function loadSyntheticFixtures(pool: Pool): Promise<void> {
  const sql = await fs.readFile(path.join(fixturesDir, "synthetic.sql"), "utf8");
  await pool.query(sql);
}
