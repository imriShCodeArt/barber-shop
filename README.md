# Rails

A Next.js template and npm packages for appointment booking apps. This branch is a new start. The source directories and the documentation set are placeholders.

The previous version is [v0.1.2](https://github.com/imriShCodeArt/barber-shop/tree/v0.1.2). It is not the specification for this version.

## Repository

- `packages/core` — shared booking rules
- `packages/postgres` — PostgreSQL storage for those rules
- `packages/ui` — shared React components
- `template` — the app created for one business

A directory that should hold source files contains `README.md` and a `placeholder` file. Replace the placeholder with the first real file, then delete the placeholder.

`node scripts/write-skeleton.mjs` creates any missing directory readme or placeholder and does not overwrite an existing file. `node scripts/write-skeleton.mjs --force-readmes` rewrites the directory readmes.

## Documents in use

- [README.md](README.md) — this file
- [AGENTS.md](AGENTS.md) — rules for an agent changing the repository

## Document placeholders

These files stay so each subject has a place. They have no text for this version yet.

- [PRODUCT_SPEC.md](PRODUCT_SPEC.md)
- [UI_SPEC.md](UI_SPEC.md)
- [DOMAIN_MODEL.md](DOMAIN_MODEL.md)
- [ARCHITECTURE.md](ARCHITECTURE.md)
- [ROADMAP.md](ROADMAP.md)
- [PROJECT_MANAGEMENT.md](PROJECT_MANAGEMENT.md)
- [DELIVERY.md](DELIVERY.md)
- [CONTRIBUTING.md](CONTRIBUTING.md)
- [GOVERNANCE.md](GOVERNANCE.md)
- [SECURITY.md](SECURITY.md)
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)
- [CHANGELOG.md](CHANGELOG.md)

Node.js 24. From the repository root, `npm install` then `npm run build` builds the empty packages.

Licensed under the [Apache License 2.0](LICENSE).
