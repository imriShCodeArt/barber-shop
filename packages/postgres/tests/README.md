# Tests

Integration tests live in `integration`. Each one creates a database, migrates it, and drops it.

This package imports `@clearweb/rails`, Drizzle and the PostgreSQL driver only.

Where a change belongs is in [Contributing](../../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../../ARCHITECTURE.md#dependency-rules).
