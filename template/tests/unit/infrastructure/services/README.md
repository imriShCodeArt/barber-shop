# Service tests

Tests for authentication and monitoring belong here.

Name a test for the module it covers, such as `appointment.test.ts`. Replace `placeholder.ts` with the first test of the services, then delete the placeholder.

Each layer uses only layers further in. `app` reaches a controller through `di` and does not call use cases, repositories or services. Only `di` and `scripts` import `@clearweb/rails-postgres`.

Where a change belongs is in [Contributing](../../../../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../../../../ARCHITECTURE.md#dependency-rules).
