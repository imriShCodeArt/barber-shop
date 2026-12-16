# `@clearweb/rails`

On the `skeleton` branch every source directory holds a readme and a placeholder. The modules below are the public API to rebuild. The implemented package is on `main` at `v0.1.2`.

Rails by Clear Web IL provides appointment booking rules for Node.js 24 and later. This package does not depend on a web framework, a database driver, or the Rails UI.

## Public API

- `@clearweb/rails` exports the booking, availability, appointment management, and business management use-case factories. It also exports their input and result types, domain errors, and the repository and service interfaces the factories accept.
- `@clearweb/rails/testing` exports in-memory repositories and services for tests.

Wire the use cases to implementations of the exported interfaces. For PostgreSQL, use the implementations from `@clearweb/rails-postgres`. Import from the two public entry points rather than from built files under `dist`.

## Packing from this repository

Install the workspace dependencies at the repository root, then run `npm pack -w @clearweb/rails -w @clearweb/rails-postgres -w @clearweb/rails-ui`. Each package's `prepack` builds fresh output and copies in the repository's Apache 2.0 license. The PostgreSQL hook builds core first so it can also be packed on its own. Leave npm lifecycle scripts enabled when packing.
