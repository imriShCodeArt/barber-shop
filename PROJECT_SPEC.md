# Project Specification

> Living document defining the purpose, scope, and guiding principles of this repository. Update it as the project evolves.

**Version:** 0.1.0  
**Status:** MVP definition

## 1. Overview

This repository provides an open-source framework for developing web applications for appointment-based businesses, such as barber shops, beauty salons, and other service businesses with similar operational workflows.

Its purpose is to reduce repetitive development by providing reusable business logic, functional modules, and well-defined interfaces, while preserving the developer's freedom to design, brand, and customize each application independently.

The framework is the open-source foundation of a broader App Factory initiative, following an Open Core model. It must remain independently useful without relying on any commercial platform.

## 2. Target Users

- Web developers building custom applications for appointment-based businesses.
- Development agencies and independent service providers.
- AI development agents capable of building applications using documented interfaces and conventions.

The businesses and their customers are the end users of applications built with the framework, rather than the primary users of the framework itself.

## 3. Functional Scope

The framework is intended to provide reusable modules for:

- Services, pricing, and appointment durations.
- Staff management, working hours, and availability.
- Appointment booking, rescheduling, and cancellation.
- Scheduling rules and prevention of booking conflicts.
- Minimal customer identification, contact details and authorized appointment access for the MVP; advanced customer management is a later extension.
- Business configuration, including business identity, time zone, currency and initial administrative access.
- Authentication integration and role-based access control.

Future modules may include payment provider integrations, notifications, and business analytics.

## 4. Design Principles

- **Modularity:** Applications consume only the modules they require.
- **Separation of concerns:** Business logic is independent of presentation and branding.
- **Extensibility:** Developers can customize business rules and integrate external services through documented extension points, without modifying the core where supported.
- **Design freedom:** The framework does not prescribe a fixed visual identity or page layout. UI components, if provided, are optional.
- **Independence:** Applications can be developed and deployed without proprietary services from the commercial platform.
- **Reliability:** Core business logic is tested, with particular attention to scheduling consistency, authorization, and data integrity.
- **Developer experience (DX):** Public APIs, examples, documentation, and upgrade guidance support human developers and AI agents.

## 5. Repository Deliverables

- Reusable domain logic and functional modules.
- Documented public APIs, types, and extension interfaces.
- Automated tests for core functionality.
- Example applications demonstrating real-world usage.
- Development, integration, and deployment documentation.

## 6. Minimum Viable Product (MVP)

The initial use case is a barber shop. The MVP focuses on business configuration, service configuration, staff management, availability, appointment scheduling, minimal customer identification and authorized appointment access.

Start from generic, predictable appointment workflows and explicit working assumptions. Upfront external research, stakeholder interviews, and market validation are not prerequisites for defining or implementing the MVP. Refine assumptions through feedback after a usable MVP exists; continue to verify functional correctness with acceptance criteria and automated tests.

It should include a working reference application and documentation demonstrating how to build, customize, test, and deploy an application using the framework.

The MVP should validate reusability by supporting at least two independently branded applications built on the same core without modifying its source code.

Payments, notifications, advanced CRM, loyalty, marketing automation, advanced analytics, commercial automation, and AI-powered application generation are outside the initial MVP scope. Detailed initial workflow proposals are maintained in [USE_CASES.md](docs/product/USE_CASES.md), with document precedence and approval rules in the [documentation index](docs/README.md).

## 7. Success Criteria

- Multiple distinct applications can be built using the same core.
- Common functionality does not need to be reimplemented for each application.
- Application-specific branding, layouts, and supported business rules can be customized independently.
- Core scheduling logic reliably prevents invalid or conflicting bookings.
- Development time is measurably reduced compared with implementing equivalent functionality from scratch.
- Developers can adopt the framework using its public documentation and examples without depending on the commercial platform.

## 8. Project Boundaries

This repository is a developer-oriented framework, not a finished appointment management SaaS, a mandatory hosting service, or a no-code application builder.

Commercial application generation, managed deployment, and other proprietary productivity services belong to the broader Open Core initiative and are not required to use this repository.

## 9. Open Decisions

The [governance model](GOVERNANCE.md) is established. The experimental `draft` branch is a reference for evaluating implementation options, not an accepted architecture. The following decisions remain open and should be documented as they are resolved:

- Technology stack and repository architecture.
- Package boundaries, public API design, and extension mechanisms.
- Data persistence and integration contracts.
- Deployment and tenancy models.
- Any additional contributor-specific requirements beyond the established [governance policy](GOVERNANCE.md).
- Quantitative performance, reliability, and development-efficiency targets.
- Exact scope and sequencing of future modules.


## Licensing

The open-source framework is licensed under [Apache License 2.0](LICENSE).
