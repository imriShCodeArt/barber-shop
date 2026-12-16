# In-memory test doubles

In-memory repositories and services for unit tests belong here. `index.ts` is the `@clearweb/rails/testing` entry.

Keep `index.ts` as that entry. Name a double for what it stands in for, such as `repositories.mock.ts`. Replace `placeholder.ts` with the first double, then delete the placeholder.

This package imports no framework, database library, React, or other package from this repository. Booking rules stay here, not in the template or the UI package.

Where a change belongs is in [Contributing](../../../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../../../ARCHITECTURE.md#dependency-rules).
