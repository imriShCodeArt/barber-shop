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
npm run check:architecture
npm run typecheck
npm test
npm run db:up
npm run db:migrate
npm run db:fixture
npm run test:adapters
npm run test:app
npm run test:e2e
npm run deploy:local
```

- `npm run check:architecture` tests and checks the accepted package boundaries. Core does not import apps, concrete adapters or the Next.js/React/PostgreSQL stack. Adapters and apps use public workspace package entry points, not another package's internal files. The check covers literal imports, re-exports and runtime dependency declarations; it does not replace authorization or scheduling tests.
- `npm test` runs `packages/core` unit tests and does not need PostgreSQL or `apps/` UI.
- `npm run test:adapters` runs PostgreSQL integration tests against `TEST_DATABASE_URL` (defaults from `.env.example`).
- `npm run test:e2e` migrates, loads synthetic fixtures, and covers booking, setup, staff access, catalog, customer account recovery, schedules, amendments, cancellation, manual entry, outcomes, guest retrieval, guest-record linking, concurrent booking and a failed amendment. Domain rules stay in `packages/core` application tests. Each database file uses a private schema on a database whose name includes `test`, so adapter and end-to-end files can run together. CI fails a database step when its tests were skipped.
- `.env.example` holds local Compose credentials only. Copy to `.env` if you override them. Never commit `.env`, `*.pem`, `*.key`, or personal data. See [SECURITY.md](SECURITY.md).
- Fixtures in `packages/adapters/fixtures/synthetic.sql` are synthetic.

Pull requests to `main` run `.github/workflows/ci.yml` (package boundaries, typecheck, unit, integration, app wiring, e2e entry). CI uses an ephemeral PostgreSQL 16 service. Those passwords are not production secrets.

## Independent deployment

Each branded app is a separate operator-owned instance ([ARCHITECTURE.md](ARCHITECTURE.md)). There is no shared SaaS host in this workflow.

1. Copy `.env.example` to `.env` and set `DATABASE_URL` for that instance only.
2. `npm install` (or `npm ci` on a clean host).
3. `npm run deploy:local` starts that instance's PostgreSQL and applies migrations.
4. Run `npm run build`. In the untracked `.env`, set `BARBER_OWNER_LOGIN`, `BARBER_OWNER_PASSWORD`, `BARBER_BUSINESS_NAME`, `BARBER_TIME_ZONE` (an IANA name such as `America/New_York`) and `BARBER_CURRENCY` (such as `USD`).
5. Run `npm run operator:barber -- setup` once to create the business and owner. Set `BARBER_BUSINESS_ID` in `.env` to the ID it prints and remove `BARBER_OWNER_PASSWORD` from the file.
6. Run `npm run start:barber` and open [http://127.0.0.1:3000](http://127.0.0.1:3000). Use this exact address for local forms. Sign in as the owner and follow the **Today** setup checklist: add a barber and service, assign the service, and set working hours.

Use **Working hours** to edit a barber's weekly schedule, breaks, and one-off changes in the shop's time zone. **Preview customer booking** lets you try the steps without saving an appointment. To test a real guest booking, open the public address in a private window, book with synthetic details, and find the result under **Staff → Appointments**.

A second brand is another `apps/` tree and another Compose/database. Do not point two brands at one shared production database unless they are the same operator instance with isolated businesses.

For a deployed instance, use an operator-owned PostgreSQL database and terminate HTTPS at your reverse proxy. Set `BARBER_ORIGIN` to the exact public HTTPS origin, `BARBER_SIGNING_KEY` to a persistent secret of at least 32 cryptographically random bytes encoded as base64url, and `HOST`/`PORT` to the private listener the proxy can reach. Apply rate limits at the proxy to sign-in, registration, recovery and booking requests; do not log form bodies or cookies. For a build artifact, use `npm ci --omit=dev` and `node --env-file=.env packages/adapters/dist/bin/migrate.js` before setup/start. The **Package independent deployment** workflow (`workflow_dispatch`) uploads the build; it does not select or publish to a host.

The public app accepts recovery codes but never issues them. After independently verifying an account owner's entitlement, a trusted deployment operator can set `BARBER_RECOVERY_LOGIN` and run `npm run operator:barber -- account-recovery`. Deliver the code privately. Do not grant shell access to staff for this purpose. Staff-assisted guest recovery and linking remain separate in the staff desk and require independently verified entitlement.

The app's text is English; dates and money use the browser's locale preference, and appointment times always use the selected business's time zone.

## Review and licensing

Maintainers review contributions for fit, correctness, and maintainability. The founder retains exclusive merge authority under [GOVERNANCE.md](GOVERNANCE.md). Submit only material you have the right to contribute. Contributions are subject to the repository's [Apache License 2.0](LICENSE). Preserve applicable attribution and notices.
