# App migrations

SQL migrations for this app's own tables belong here. `scripts/migrate.ts` applies the postgres package migrations first, then these files.

Drizzle Kit writes `meta/` when you generate a migration. Replace `placeholder.sql` with the first migration, then delete the placeholder.

Each layer uses only layers further in. `app` reaches a controller through `di` and does not call use cases, repositories or services. Only `di` and `scripts` import `@clearweb/rails-postgres`.

Where a change belongs is in [Contributing](../../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../../ARCHITECTURE.md#dependency-rules).
