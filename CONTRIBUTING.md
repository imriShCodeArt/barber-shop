# Contributing

Thank you for contributing to the template and packages for appointment-based web apps.

## Before starting

- Read the [product specification](PRODUCT_SPEC.md), [domain model](DOMAIN_MODEL.md), [architecture](ARCHITECTURE.md), [strategic roadmap](ROADMAP.md) and [project management](PROJECT_MANAGEMENT.md). For UI work, also read the [UI specification](UI_SPEC.md) and the [current package API](packages/ui/README.md).
- Read the [governance](GOVERNANCE.md) policy and the [code of conduct](CODE_OF_CONDUCT.md).
- Search existing issues and pull requests so that you do not duplicate work.
- Open or reuse an issue in [Project #9](https://github.com/users/imriShCodeArt/projects/9) before starting a new feature, public API change or architecture change; wait until it is Ready or explicitly authorized by the founder.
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
| Booking rules, access decisions and shared appointment data operations | A logic package |
| Reusable presentation and interactions for customers and staff | The optional UI package |
| Page layouts, navigation destinations, controllers, sign-in, wiring and the default theme | The template |
| Something only one client needs | That client's delivered app, not this repository |

## Quality expectations

- Keep to the [dependency rules](ARCHITECTURE.md#dependency-rules). The logic packages contain no UI, and the UI package contains no booking rules.
- A change to a booking rule comes with a test for it.
- A package change that forces work in delivered apps needs a major version and upgrade steps in the [changelog](CHANGELOG.md).
- UI package components work with a keyboard and a screen reader, take their colours, fonts and spacing from the theme, and let the app replace their text.
- Use made-up data in tests and examples. Never commit credentials, `.env` files or real customer data. See [SECURITY.md](SECURITY.md).
- Add a dependency only when the change needs it.

### Reviewing UI work

- Start with the task a customer, staff member or owner needs to finish. Show how the shared pattern works in the template. Keep one-off page composition in the app and propose any new public API before implementing it.
- For a shared component, document its data, actions, states, keyboard behaviour, messages, theme and replacement example. Extend the component fixture and browser tests. Preserve existing consumers and themes.
- For a page change, test the whole task through controllers, including a relevant failure or empty state. Check focus, retained input and the next action after recovery.
- Include phone and desktop examples in the pull request. Note light/dark, keyboard and screen-reader checks performed and any gaps. The [standalone review](UI_SPEC.md#acceptance-checks) covers the whole app before a relevant release.

## Development commands

You need Node.js 24 or later, npm, and Docker for the local PostgreSQL database.

Set up once:

```sh
npm install
npm run db:up                           # start PostgreSQL in Docker, on port 5433
cp template/.env.example template/.env  # the database address for local work
npm run build                           # build the packages, which the template uses
npm run db:migrate                      # create the tables
npm run db:seed                         # add a sample business to an empty database
```

Run the template at <http://localhost:3000>:

```sh
npm run dev
```

After changing a package, run `npm run build` again so that the template sees the change.

Run the checks that CI runs:

| Command | Checks |
| --- | --- |
| `npm run format` | Formatting, with Prettier |
| `npm run typecheck` | Types in the packages and the template |
| `npm run lint` | The template's lint rules, including the [dependency rules](ARCHITECTURE.md#dependency-rules) |
| `npm test` | Unit tests of `core` and the template. No database needed |
| `npm run test:db` | Tests of `postgres` against the local PostgreSQL, including simultaneous bookings |
| `npm run test:e2e` | Playwright checks through the template against a disposable PostgreSQL database, plus keyboard and accessibility checks of the packaged UI |
| `npm run build:template` | The packages and a production build of the template. It also runs the migrations |
| `npm run test:delivery` | Packs the Rails packages and builds a temporary copy of the app outside the workspace without publishing |

Before running the browser checks, build the packages and install Chromium once with `npx playwright install chromium`.

To include the owner activation database tests when running `npm test`, set `OWNER_SETUP_TEST_DATABASE_URL` to the local PostgreSQL connection string.

The standalone UI fixture is at `template/tests/fixtures/ui`. For a manual keyboard or screen-reader check, build the packages, then run `npm exec --no -- vite tests/fixtures/ui --host 127.0.0.1 --port 3212 --strictPort` from `template`. Open <http://127.0.0.1:3212>, choose a service and staff member, then enter `2027-01-02` for two available times or another date for the empty state. Submit a name without contact details to hear the form error. Continue to the staff calendar and reservation details to check filter labels, the schedule list and the detail terms. Add `?custom-service` to try the same flow with a native select in place of `ServicePicker`.

`npm run db:down` stops the database. Its data is kept in a Docker volume.

### Set up the first owner

For a fresh database, use [`db:setup`](DELIVERY.md#deploy-and-set-up-the-owner) from the `template` directory after migrating, instead of seeding. Use `http://localhost:3000` as the origin for the local server.

For an existing sample database without an owner, create the owner's sign-in account in the app. Copy its account ID from `/account` while signed in as that account, then run `npm run db:owner -- <account-id> "<staff name>"` against the sample database. This operator command grants the first owner and refuses to replace an existing owner. Give access only to an account ID shared by the intended staff member; signing up does not verify ownership of an email address.

### Deploying the template from this repository

Use these settings to deploy the template from the monorepo. To create and deploy a standalone app that installs Rails from npm, follow the [delivery guide](DELIVERY.md).

- **Root Directory:** `template`
- **Build Command:** `cd .. && npm run build:template`
- **Node.js Version:** 24.x
- **Environment variable:** `DATABASE_URL`, the pooled connection string of a PostgreSQL database. Adding a Neon database to the project from Vercel's marketplace sets it.

The test deployment was made with the Vercel CLI, from the repository root, with these steps:

1. `vercel project add <name>`, then set the settings above with `vercel api /v9/projects/<name> -X PATCH -f rootDirectory=template -f framework=nextjs -f nodeVersion=24.x -f "buildCommand=cd .. && npm run build:template"`. The project's settings page on vercel.com has the same fields, but that route was not tried.
2. `vercel link --yes --project <name>`
3. `vercel integration add neon --plan free_v3 -m region=iad1 -m auth=false --no-env-pull`
4. `vercel deploy --prod`
5. `vercel env run -e production -- npm run db:seed`, once, to add the sample business.

The build runs the migrations, so every deployment brings the database up to date first. For a fresh database, the [setup command](DELIVERY.md#deploy-and-set-up-the-owner) can replace the sample seed step.

The Vercel CLI uploads the files in the folder and reads `.vercelignore`, not `.gitignore`. Keep `.env` files listed in `.vercelignore`, or the CLI uploads them with the source.

The Neon database is connected to the Production, Preview and Development environments of the Vercel project, so a preview deployment runs its migrations against the same database as production. Deploying by CLI does not connect the project to GitHub, so a push does not deploy.

## Licensing

Contributions are licensed under the repository's [Apache License 2.0](LICENSE). Submit only material you have the right to contribute, and keep existing attribution and notices.
