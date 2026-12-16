# Application tests

Tests for sign-in use cases and this app's interfaces live in the child folders. When the tests run, the container supplies the `.mock.ts` implementations.

Each layer uses only layers further in. `app` reaches a controller through `di` and does not call use cases, repositories or services. Only `di` and `scripts` import `@clearweb/rails-postgres`.

Where a change belongs is in [Contributing](../../../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../../../ARCHITECTURE.md#dependency-rules).
