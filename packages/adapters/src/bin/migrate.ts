import { createPool, requiredDatabaseUrl } from "../postgres/pool.js";
import { migrate } from "../postgres/migrate.js";

const pool = createPool(requiredDatabaseUrl());
try {
  await migrate(pool);
} finally {
  await pool.end();
}
