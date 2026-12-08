import { AsyncLocalStorage } from "node:async_hooks";
import type { UnitOfWork } from "@barber-shop/core";
import type { Pool, PoolClient } from "pg";

const transaction = new AsyncLocalStorage<PoolClient>();

export function createPostgresUnitOfWork(pool: Pool): UnitOfWork {
  return {
    async execute<T>(work: () => Promise<T>): Promise<T> {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        try {
          const result = await transaction.run(client, work);
          await client.query("COMMIT");
          return result;
        } catch (error) {
          await client.query("ROLLBACK");
          throw error;
        }
      } finally {
        client.release();
      }
    },
  };
}

export function currentClient(pool: Pool): Pool | PoolClient {
  return transaction.getStore() ?? pool;
}
