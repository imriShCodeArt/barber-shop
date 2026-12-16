# Browser tests

Playwright checks through the running template belong here. They use a disposable PostgreSQL database and made-up customers.

Name a file for the journey, such as `booking.spec.ts`. Replace `placeholder.ts` with the first journey, then delete the placeholder.

Each layer uses only layers further in. `app` reaches a controller through `di` and does not call use cases, repositories or services. Only `di` and `scripts` import `@clearweb/rails-postgres`.

Where a change belongs is in [Contributing](../../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../../ARCHITECTURE.md#dependency-rules).
