# Rules

Pure booking rules belong here, including availability and conversion between local time and an exact instant. A rule takes values in and returns a result. It does not read the database or the clock itself.

Name a file for the rule, such as `availability.ts`. Replace `placeholder.ts` with the first rule, then delete the placeholder.

This package imports no framework, database library, React, or other package from this repository. Booking rules stay here, not in the template or the UI package.

Where a change belongs is in [Contributing](../../../../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../../../../ARCHITECTURE.md#dependency-rules).
