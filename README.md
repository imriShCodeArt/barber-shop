# Appointment-Based Web Application Framework

Build distinctive web applications for barber shops, beauty salons and similar appointment-based businesses without rebuilding common business logic.

An Apache-2.0 open-source framework for developers, agencies and AI development agents. Reuse scheduling, services, staff and access control while retaining independent branding, layouts and business configuration. The open core must work without proprietary App Factory services.

## Project status

Early development: `main` contains the tested appointment workflows and a server-rendered barber shop reference app. The [ecosystem characterization proposal](PRODUCT_SPEC.md#ecosystem-characterization-proposal) builds on them with a Next.js starter, replaceable adapters and optional React components. It is not a release announcement. A second independently deployed and branded app will validate reuse without modifying Core.

No supported production release. Pull requests to `main` run CI. Local commands: `npm install`, `npm run typecheck`, `npm test`, `npm run db:up`, `npm run db:migrate`, `npm run deploy:local`. See [CONTRIBUTING.md](CONTRIBUTING.md). `main` is the authoritative documentation and implementation branch.

## Documentation

- [Product specification](PRODUCT_SPEC.md) — MVP scope, use cases and requirements.
- [Domain model](DOMAIN_MODEL.md) — concepts, relationships and invariants.
- [Architecture](ARCHITECTURE.md) — accepted module map, technical decisions and open questions.
- [Roadmap](ROADMAP.md) — milestones.
- [Agent guidelines](AGENTS.md) — instructions for AI-assisted contributions.

## Contributing

See [issues](https://github.com/imriShCodeArt/barber-shop/issues), [discussions](https://github.com/imriShCodeArt/barber-shop/discussions), [contributing](CONTRIBUTING.md), [governance](GOVERNANCE.md), [code of conduct](CODE_OF_CONDUCT.md) and [security](SECURITY.md).

Licensed under [Apache License 2.0](LICENSE).
