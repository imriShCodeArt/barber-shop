# `@clearweb/rails-postgres`

On the `skeleton` branch every source directory holds a readme and a placeholder. The modules below are the public API to rebuild. The implemented package is on `main` at `v0.1.2`.

PostgreSQL repositories and migrations for Rails by Clear Web IL. This package runs on Node.js 24 and later and implements the repository and transaction interfaces from `@clearweb/rails`.

## Public API

- `@clearweb/rails-postgres` exports the PostgreSQL repository classes, `TransactionManagerService`, the `BookingDatabase` type, and the Drizzle `schema` for booking data. Pass the app's Drizzle node-postgres connection to the repositories and transaction manager.
- `@clearweb/rails-postgres/migrate` exports `migrate(db)`. Run it from a Node.js script before starting the app. It finds the packaged SQL relative to its own location and skips migrations it has already applied. Do not bundle this entry point into the app.

The package owns the `booking` PostgreSQL schema and tracks its migrations separately from the app's migrations. Apply the package migrations first, then apply any migrations that belong to the app.
