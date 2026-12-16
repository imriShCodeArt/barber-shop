# Models

The account, session and cookie models belong here. A password is stored only as a salted scrypt hash. A session is a random token; the database stores a hash of it.

Name a file for the model, such as `account.ts`. Replace `placeholder.ts` with the first model, then delete the placeholder.

Each layer uses only layers further in. `app` reaches a controller through `di` and does not call use cases, repositories or services. Only `di` and `scripts` import `@clearweb/rails-postgres`.

Where a change belongs is in [Contributing](../../../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../../../ARCHITECTURE.md#dependency-rules).
