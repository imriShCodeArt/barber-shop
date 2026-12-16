# Services

The transaction manager belongs here. It runs one use case on one database connection and rolls back when any step fails.

Name the file `transaction-manager.service.ts`. Replace `placeholder.ts` with it, then delete the placeholder.

This package imports `@clearweb/rails`, Drizzle and the PostgreSQL driver only.

Where a change belongs is in [Contributing](../../../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../../../ARCHITECTURE.md#dependency-rules).
