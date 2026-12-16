# Application layers

Sign-in, accounts and anything that differs per delivered app live in the layer folders here. Booking rules stay in `@clearweb/rails`.

Each layer uses only layers further in. `app` reaches a controller through `di` and does not call use cases, repositories or services. Only `di` and `scripts` import `@clearweb/rails-postgres`.

Where a change belongs is in [Contributing](../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../ARCHITECTURE.md#dependency-rules).
