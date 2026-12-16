# Unit tests

Controller and sign-in tests live in the folders that mirror `src`. The check that the dependency rule rejects a forbidden import belongs in this folder, as `layer-rule.test.ts`. Do not put a test in a directory named `app`: the lint rule would treat that file as a page.

A test may import any layer. Use made-up data. Replace `placeholder.ts` with `layer-rule.test.ts` or the first shared helper, then delete the placeholder.

Each layer uses only layers further in. `app` reaches a controller through `di` and does not call use cases, repositories or services. Only `di` and `scripts` import `@clearweb/rails-postgres`.

Where a change belongs is in [Contributing](../../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../../ARCHITECTURE.md#dependency-rules).
