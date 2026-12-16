# Container modules

One module binds the interfaces of one area: accounts, authentication, booking, the database, monitoring, and any area added later. Bind each interface to an implementation from this app or from `@clearweb/rails-postgres`.

Name a file for the area, such as `booking.module.ts`. Replace `placeholder.ts` with the first module, then delete the placeholder.

Each layer uses only layers further in. `app` reaches a controller through `di` and does not call use cases, repositories or services. Only `di` and `scripts` import `@clearweb/rails-postgres`.

Where a change belongs is in [Contributing](../../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../../ARCHITECTURE.md#dependency-rules).
