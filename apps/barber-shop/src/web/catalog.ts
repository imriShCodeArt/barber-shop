import type { Pool } from "@barber-shop/adapters";
import type { Catalog } from "./views.js";

/** App read model for public menus. Core still validates eligibility and quotes. */
export async function readPublicCatalog(pool: Pool, businessId: string): Promise<Catalog> {
  const [workers, services, eligibility] = await Promise.all([
    pool.query<Catalog["workers"][number]>(
      "SELECT id, display_name AS name FROM workers WHERE business_id = $1 AND active ORDER BY display_name, id",
      [businessId],
    ),
    pool.query<Catalog["services"][number]>(
      `SELECT id, name, default_price AS price, default_duration_seconds AS "durationSeconds"
       FROM services WHERE business_id = $1 AND active ORDER BY name, id`,
      [businessId],
    ),
    pool.query<Catalog["eligibility"][number]>(
      `SELECT ws.worker_id AS "workerId", ws.service_id AS "serviceId"
       FROM worker_services ws
       JOIN workers w ON w.id = ws.worker_id AND w.business_id = ws.business_id AND w.active
       JOIN services s ON s.id = ws.service_id AND s.business_id = ws.business_id AND s.active
       WHERE ws.business_id = $1`,
      [businessId],
    ),
  ]);
  return { workers: workers.rows, services: services.rows, eligibility: eligibility.rows };
}
