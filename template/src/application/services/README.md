# Service interfaces

The authentication service, sign-in attempt limit, instrumentation and crash reporter belong here. The default monitoring implementations do nothing, so the first deployment needs no monitoring account.

End a file name with `.service.interface.ts`. Replace `placeholder.ts` with the first interface, then delete the placeholder.

Each layer uses only layers further in. `app` reaches a controller through `di` and does not call use cases, repositories or services. Only `di` and `scripts` import `@clearweb/rails-postgres`.

Where a change belongs is in [Contributing](../../../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../../../ARCHITECTURE.md#dependency-rules).
