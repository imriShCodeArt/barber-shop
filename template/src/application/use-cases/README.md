# Use cases

Sign-in, sign-up and sign-out belong here. What a signed-in person may do is decided in `@clearweb/rails` from the account id a controller passes in. A use case is a function that receives what it depends on.

Follow the reference file names, such as `sign-in.use-case.ts`. Replace `placeholder.ts` with the first use case, then delete the placeholder.

Each layer uses only layers further in. `app` reaches a controller through `di` and does not call use cases, repositories or services. Only `di` and `scripts` import `@clearweb/rails-postgres`.

Where a change belongs is in [Contributing](../../../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../../../ARCHITECTURE.md#dependency-rules).
