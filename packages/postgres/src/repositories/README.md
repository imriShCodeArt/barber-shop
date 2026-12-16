# Repositories

PostgreSQL implementations of the repository interfaces from `@clearweb/rails` belong here. Writes that must succeed or fail together run through the transaction manager.

Name a file for the interface it implements, such as `appointments.repository.ts`. Replace `placeholder.ts` with the first repository, then delete the placeholder.

This package imports `@clearweb/rails`, Drizzle and the PostgreSQL driver only.

Where a change belongs is in [Contributing](../../../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../../../ARCHITECTURE.md#dependency-rules).
