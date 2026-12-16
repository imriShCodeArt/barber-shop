# Controller tests

Tests for `src/interface-adapters/controllers` belong here. Cover the happy path and one failure or empty state for each operation a page uses.

Name a test for the module it covers, such as `appointment.test.ts`. Replace `placeholder.ts` with the first test of the controllers, then delete the placeholder.

Each layer uses only layers further in. `app` reaches a controller through `di` and does not call use cases, repositories or services. Only `di` and `scripts` import `@clearweb/rails-postgres`.

Where a change belongs is in [Contributing](../../../../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../../../../ARCHITECTURE.md#dependency-rules).
