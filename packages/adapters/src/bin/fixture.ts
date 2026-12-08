import { createPool, requiredDatabaseUrl } from "../postgres/pool.js";
import { loadSyntheticFixtures } from "../postgres/load-fixtures.js";

const pool = createPool(requiredDatabaseUrl());
try {
  await loadSyntheticFixtures(pool);
} finally {
  await pool.end();
}
