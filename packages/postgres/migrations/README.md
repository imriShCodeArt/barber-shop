# Booking migrations

SQL migrations for the `booking` schema belong here. The package applies these files before the delivered app applies its own. An exclusion constraint in this folder stops two appointments for the same staff member from overlapping.

Drizzle Kit writes `meta/` when you generate a migration. Replace `placeholder.sql` with the first migration, then delete the placeholder.

This package imports `@clearweb/rails`, Drizzle and the PostgreSQL driver only.

Where a change belongs is in [Contributing](../../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../../ARCHITECTURE.md#dependency-rules).
