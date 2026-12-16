# PostgreSQL package entry

`index.ts` is the public entry of `@clearweb/rails-postgres`. `migrate.ts` is the `@clearweb/rails-postgres/migrate` entry. `schema.ts` defines the `booking` tables, `database.ts` opens the connection, and `locks.ts` names the advisory locks.

Keep `index.ts` and `migrate.ts`. Replace `placeholder.ts` with the first of `schema.ts`, `database.ts` or `locks.ts`, then delete the placeholder.

This package imports `@clearweb/rails`, Drizzle and the PostgreSQL driver only.

Where a change belongs is in [Contributing](../../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../../ARCHITECTURE.md#dependency-rules).
