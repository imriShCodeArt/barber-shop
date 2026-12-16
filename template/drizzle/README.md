# App database

This app's Drizzle client and tables belong here. Accounts and sessions are stored by this app. Appointment tables stay in `@clearweb/rails-postgres`, in the PostgreSQL schema `booking`. `schema.ts` is the schema Drizzle Kit reads.

Keep `schema.ts` as the schema path. `index.ts` is the database client. Replace `placeholder.ts` with the first other module, then delete the placeholder.

Each layer uses only layers further in. `app` reaches a controller through `di` and does not call use cases, repositories or services. Only `di` and `scripts` import `@clearweb/rails-postgres`.

Where a change belongs is in [Contributing](../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../ARCHITECTURE.md#dependency-rules).
