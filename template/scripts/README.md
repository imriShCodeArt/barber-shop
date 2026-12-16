# Commands

`migrate.ts` applies both sets of migrations. `setup.ts` initialises an empty database and prints a one-time owner link. `seed.ts` and `bootstrap-owner.ts` remain for the earlier sample and owner workflows. `test-browser.ts` starts the Playwright checks.

Replace `placeholder.ts` with the first command, then delete the placeholder.

Each layer uses only layers further in. `app` reaches a controller through `di` and does not call use cases, repositories or services. Only `di` and `scripts` import `@clearweb/rails-postgres`.

Where a change belongs is in [Contributing](../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../ARCHITECTURE.md#dependency-rules).
