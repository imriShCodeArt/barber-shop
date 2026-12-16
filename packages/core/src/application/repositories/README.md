# Repository interfaces

Interfaces for appointments, customers, services, staff members and the business belong here. The PostgreSQL implementations live in `@clearweb/rails-postgres`.

End a file name with `.repository.interface.ts`, such as `appointments.repository.interface.ts`. Replace `placeholder.ts` with the first interface, then delete the placeholder.

This package imports no framework, database library, React, or other package from this repository. Booking rules stay here, not in the template or the UI package.

Where a change belongs is in [Contributing](../../../../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../../../../ARCHITECTURE.md#dependency-rules).
