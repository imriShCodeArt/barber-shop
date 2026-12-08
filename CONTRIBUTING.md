# Contributing

Thank you for contributing to the open-source appointment application framework.

## Before starting

- Read the [product specification](PRODUCT_SPEC.md), [roadmap](ROADMAP.md), [governance](GOVERNANCE.md), and [code of conduct](CODE_OF_CONDUCT.md).
- Consult [DOMAIN_MODEL.md](DOMAIN_MODEL.md) and [ARCHITECTURE.md](ARCHITECTURE.md) for current proposals.
- Record significant architecture decisions in the [ARCHITECTURE.md](ARCHITECTURE.md) decision log. Do not add a standalone ADR unless that log says the decision needs its own file.
- Search existing issues and pull requests to avoid duplication.
- Discuss significant features, architectural changes, and changes to public interfaces in an issue before implementing them.
- Documentation fixes and small improvements may be submitted directly as pull requests.

## Workflow

1. Fork the repository or, if authorized, create a focused temporary branch from the latest `main`.
2. Make a small, coherent change and document its purpose.
3. Add or update relevant tests and documentation. Run documented checks once available.
4. Open a pull request targeting `main`, describing the change, rationale, validation, and compatibility implications.
5. Address review feedback. The founder alone makes the final merge decision; squash and merge is the preferred method.
6. Once merged, delete the eligible temporary branch after verifying its changes are incorporated. Start new work from the latest `main`.

## Branches

- `main`: authoritative documentation and approved implementation; protected against direct contributions.
- Temporary branches: focused contributions, normally removed after successful merging.

## Quality expectations

Keep business logic separate from presentation, preserve independent use of the open core, and avoid unnecessary dependencies. Consider accessibility, localization, security, privacy, and scheduling consistency. Never commit credentials, real customer data, or material you cannot license.

## Development commands

Requires **Node.js 24** (current LTS) and **Docker** for PostgreSQL 16. npm workspaces are the package manager (npm ships with Node). Compose publishes Postgres on host port **5433** so it does not collide with a local server on 5432.

```text
npm install
npm run typecheck
npm test
npm run db:up
npm run db:migrate
npm run db:fixture
npm run test:adapters
npm run test:app
```

- `npm test` runs `packages/core` unit tests and does not need PostgreSQL or `apps/` UI.
- `npm run test:adapters` runs PostgreSQL integration tests against `TEST_DATABASE_URL` (defaults from `.env.example`).
- `.env.example` holds local Compose credentials only. Copy to `.env` if you override them. Never commit `.env` or personal data.
- Fixtures in `packages/adapters/fixtures/synthetic.sql` are synthetic.

HTTP and UI libraries are not chosen yet. The barber shop app currently wires core ports to default adapters.

## Review and licensing

Maintainers review contributions for fit, correctness, and maintainability. The founder retains exclusive merge authority under [GOVERNANCE.md](GOVERNANCE.md). Submit only material you have the right to contribute. Contributions are subject to the repository's [Apache License 2.0](LICENSE). Preserve applicable attribution and notices.
