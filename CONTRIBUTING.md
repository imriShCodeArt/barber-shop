# Contributing

Thank you for contributing to the template and packages for appointment-based web apps.

## Before starting

- Read the [product specification](PRODUCT_SPEC.md), [domain model](DOMAIN_MODEL.md), [architecture](ARCHITECTURE.md) and [roadmap](ROADMAP.md).
- Read the [governance](GOVERNANCE.md) policy and the [code of conduct](CODE_OF_CONDUCT.md).
- Search existing issues and pull requests so that you do not duplicate work.
- Open an issue before you start on a new feature, a change to a package's public API, or a change to the architecture.
- Documentation fixes and small improvements can go straight to a pull request.

## Workflow

1. Fork the repository, or create a short-lived branch from the latest `main` if you have access.
2. Make one focused change.
3. Add or update the tests and documentation that the change affects.
4. Open a pull request to `main`. Say what changed, why, how you checked it, and whether delivered apps must do anything when they upgrade.
5. Respond to review. The founder makes the merge decision, normally as a squash merge.
6. After the merge, delete the branch and start new work from the latest `main`.

## Where a change belongs

| The change | Goes in |
| --- | --- |
| A booking rule, or anything that must be identical in every delivered app | A logic package |
| A reusable booking component | The UI package |
| Pages, controllers, sign-in, wiring and the default look of a new project | The template |
| Something only one client needs | That client's delivered app, not this repository |

## Quality expectations

- Keep to the [dependency rules](ARCHITECTURE.md#dependency-rules). The logic packages contain no UI, and the UI package contains no booking rules.
- A change to a booking rule comes with a test for it.
- A package change that forces work in delivered apps needs a major version and upgrade steps in the [changelog](CHANGELOG.md).
- UI package components work with a keyboard and a screen reader, take their colours, fonts and spacing from the theme, and let the app replace their text.
- Use made-up data in tests and examples. Never commit credentials, `.env` files or real customer data. See [SECURITY.md](SECURITY.md).
- Add a dependency only when the change needs it.

## Development commands

There are none yet. The repository contains documentation only. The commands for installing, testing and running the lint check will be listed here when the workspace is set up in Phase 2 of the [roadmap](ROADMAP.md).

## Licensing

Contributions are licensed under the repository's [Apache License 2.0](LICENSE). Submit only material you have the right to contribute, and keep existing attribution and notices.
