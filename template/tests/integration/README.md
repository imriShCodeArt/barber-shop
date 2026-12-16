# Database tests

Tests of this app's own tables belong here, including owner password setup. Appointment overlap is tested in `@clearweb/rails-postgres`.

Use made-up data and a disposable database. Replace `placeholder.ts` with the first test, then delete the placeholder.

Each layer uses only layers further in. `app` reaches a controller through `di` and does not call use cases, repositories or services. Only `di` and `scripts` import `@clearweb/rails-postgres`.

Where a change belongs is in [Contributing](../../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../../ARCHITECTURE.md#dependency-rules).
