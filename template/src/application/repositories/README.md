# Repository interfaces

The accounts repository interface belongs here, plus any other store this app owns. Appointment repository interfaces come from `@clearweb/rails`.

End a file name with `.repository.interface.ts`. Replace `placeholder.ts` with the first interface, then delete the placeholder.

Each layer uses only layers further in. `app` reaches a controller through `di` and does not call use cases, repositories or services. Only `di` and `scripts` import `@clearweb/rails-postgres`.

Where a change belongs is in [Contributing](../../../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../../../ARCHITECTURE.md#dependency-rules).
