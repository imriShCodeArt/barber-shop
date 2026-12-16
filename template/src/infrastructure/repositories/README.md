# Repositories

Implementations of this app's repository interfaces belong here. Appointment repositories come from `@clearweb/rails-postgres` and are bound in `di`.

Name a file for the interface it implements, such as `accounts.repository.ts`. Add `accounts.repository.mock.ts` beside it. Replace `placeholder.ts` with the first repository, then delete the placeholder.

Each layer uses only layers further in. `app` reaches a controller through `di` and does not call use cases, repositories or services. Only `di` and `scripts` import `@clearweb/rails-postgres`.

Where a change belongs is in [Contributing](../../../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../../../ARCHITECTURE.md#dependency-rules).
