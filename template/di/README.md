# Dependency injection

`container.ts` builds the container and `types.ts` lists the injection names. `modules` holds one module per area. A page reaches a controller only through this container.

Keep the names `container.ts` and `types.ts`. Replace `placeholder.ts` with the first of those files, then delete the placeholder.

Each layer uses only layers further in. `app` reaches a controller through `di` and does not call use cases, repositories or services. Only `di` and `scripts` import `@clearweb/rails-postgres`.

Where a change belongs is in [Contributing](../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../ARCHITECTURE.md#dependency-rules).
