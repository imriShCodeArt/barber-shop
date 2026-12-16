# Services

The authentication service and the monitoring services belong here. Passwords use Node.js `crypto` scrypt. Session cookies are not readable from page scripts.

Name a file for the interface it implements, and add a `.mock.ts` beside it. Replace `placeholder.ts` with the first service, then delete the placeholder.

Each layer uses only layers further in. `app` reaches a controller through `di` and does not call use cases, repositories or services. Only `di` and `scripts` import `@clearweb/rails-postgres`.

Where a change belongs is in [Contributing](../../../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../../../ARCHITECTURE.md#dependency-rules).
