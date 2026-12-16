# Service interfaces

The clock and the transaction manager belong here. A use case receives them. It does not construct a database connection or read the system clock itself.

End a file name with `.service.interface.ts`. Replace `placeholder.ts` with the first interface, then delete the placeholder.

This package imports no framework, database library, React, or other package from this repository. Booking rules stay here, not in the template or the UI package.

Where a change belongs is in [Contributing](../../../../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../../../../ARCHITECTURE.md#dependency-rules).
