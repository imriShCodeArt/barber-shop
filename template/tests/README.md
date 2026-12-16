# Tests

`unit` mirrors `src`. `integration` covers this app's tables. `e2e` walks the app in a browser. `fixtures` holds rendered examples.

Each layer uses only layers further in. `app` reaches a controller through `di` and does not call use cases, repositories or services. Only `di` and `scripts` import `@clearweb/rails-postgres`.

Where a change belongs is in [Contributing](../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../ARCHITECTURE.md#dependency-rules).
