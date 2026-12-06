# Appointment-Based Web Application Framework

Build distinctive web applications for appointment-based businesses without rebuilding the same business logic for every project.

**Status:** Early development · MVP definition  
**License:** [Apache 2.0](LICENSE)

## Vision

Provide a reusable, modular foundation for applications serving barber shops, beauty salons, and similar service businesses. Developers should be able to focus on the business's unique needs, branding, and user experience rather than repeatedly implementing common operational workflows.

The framework is designed for web developers, development agencies, and AI development agents.

## Planned capabilities

| Core MVP | Broader scope and future extensions |
| --- | --- |
| Services, pricing, and durations | Advanced customer management (CRM) |
| Staff management, schedules and availability | Payment integrations |
| Booking, rescheduling, cancellation, and conflict prevention | Notifications |
| Authentication integration and access control | Business analytics |
| Business configuration and minimal customer identification and appointment access | Loyalty and marketing automation |

## Design philosophy

- **Reuse functionality, not designs:** keep business logic independent of presentation.
- **Modularity and extensibility:** select relevant modules, configure business rules, and integrate external services through documented interfaces.
- **Developer experience:** prioritize clear APIs, examples, documentation, and automated tests.
- **Reliability:** protect scheduling consistency, authorization, and data integrity.

```mermaid
flowchart TD
    A[Barber shop app] --> D[Shared open-source framework]
    B[Beauty salon app] --> D
    C[Other service business app] --> D
    D --> E[Services · Staff · Availability]
    D --> F[Booking · Access control]
```

Each application owns its branding, layouts, user experience, and business-specific configuration. The diagram illustrates the product concept, not a finalized technical architecture.

## Open Core

This repository is the independently usable, Apache-licensed foundation of a broader App Factory initiative. It is a developer-oriented framework, not a finished booking SaaS or no-code builder. Future commercial automation and managed services will not be required to build or deploy applications using the core.

## Project status and roadmap

The first milestone is a working barber shop reference application, followed by a second independently branded application using the same core without modifying it.

The technology stack and architecture are not finalized. Installation instructions and production-ready releases are not available yet.

The `main` branch is the authoritative location for project documentation and approved implementation. Individual documents identify whether their contents are proposed or accepted. The [draft branch](https://github.com/imriShCodeArt/barber-shop/tree/draft) preserves an experimental barber shop prototype for evaluation; its technology choices are not approved architecture, and it is not a supported release.

- [Project specification](PROJECT_SPEC.md) — scope, principles, and success criteria.
- [Documentation index](docs/README.md) — product and architecture deliverables.
- [Roadmap](ROADMAP.md) — planned development milestones.

## Contributing

Use cases, domain knowledge, design proposals, documentation, and implementation contributions are welcome. Explore [open issues](https://github.com/imriShCodeArt/barber-shop/issues) and [discussions](https://github.com/imriShCodeArt/barber-shop/discussions). See the [contribution guidelines](CONTRIBUTING.md), [governance](GOVERNANCE.md), [code of conduct](CODE_OF_CONDUCT.md), and [security policy](SECURITY.md).

## License

Licensed under the [Apache License 2.0](LICENSE).
