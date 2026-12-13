# Architecture

**Status:** Draft for founder review. The founder delegated the choices under [Decisions](#decisions) on 2026-12-10 and can reopen any of them.

## The reference

Every delivered app is a repository laid out like [nikolovlazar/nextjs-clean-architecture](https://github.com/nikolovlazar/nextjs-clean-architecture), called the reference in this document. The template reproduces the reference's folders, file naming, dependency rule and tools. Each place where it differs is listed under [Decisions](#decisions) with the reason.

The reference has no licence, so its code is not copied. The template is written for this project to the same structure.

## This repository

```text
packages/
  core/       Appointment rules: models, errors, use cases, interfaces
  postgres/   Appointment repositories and migrations for PostgreSQL
  ui/         Themed React components for customers and staff
template/     The project that each delivered app is created from
```

`core` and `postgres` are the logic packages of the [product specification](PRODUCT_SPEC.md), and [`ui`](packages/ui/README.md) is the UI package. The workspace uses the [Phase 5 release names](#proposed-package-names-for-phase-5) for these packages so the template can install the same artifacts from npm.

The repository is an npm workspace. Inside it, the template uses the packages straight from the workspace, so a package change is tested together with the template. A delivered app installs the published versions.

## A delivered app's repository

`template` has this layout, and so does every repository created from it. It is the reference's layout.

```text
app/                     Pages, components, server actions, theme (globals.css)
di/                      container.ts, types.ts, modules/
drizzle/                 Database client, this app's own schema and migrations
scripts/                 migrate.ts, seed.ts
src/
  entities/              models/, errors/
  application/           use-cases/, repositories/, services/
  infrastructure/        repositories/, services/
  interface-adapters/    controllers/
tests/unit/              Mirrors src
```

File names follow the reference: `sign-in.use-case.ts`, `book-appointment.controller.ts`, `accounts.repository.interface.ts`, and a `.mock.ts` implementation beside each real one for use in tests.

As in the reference, use cases and controllers are functions that receive what they depend on, and `di` binds them. A page or server action asks the container for a controller with `getInjection`. When tests run, the container supplies the `.mock.ts` implementations, and for the appointment interfaces the in-memory ones that `core` ships for this purpose.

## What lives where

The packages supply the appointment code, which must be the same in every delivered app. The delivered app holds everything else, in the folders where the reference has it.

| Layer | In the delivered app | From the packages |
| --- | --- | --- |
| Entities | `src/entities`: account, session and cookie models, sign-in errors | `core`: appointment models and errors |
| Application | `src/application`: sign-in, sign-up and sign-out use cases; interfaces for the accounts repository and the authentication service | `core`: appointment use cases; interfaces for the appointment repositories and the transaction manager |
| Infrastructure | `src/infrastructure`: accounts repository, authentication service, monitoring services | `postgres`: appointment repositories, transaction manager, migrations |
| Interface adapters | `src/interface-adapters`: a controller for every operation the pages use | None |
| Dependency injection | `di`: one module per area, binding each interface to an implementation from the app or from `postgres` | None |
| Frameworks and drivers | `app` and `drizzle` | `ui`: shared presentation and interactions |

A feature that only one client needs goes in the same folders of that client's repository, next to sign-in.

**Sign-in** stays in the delivered app, as in the reference, because clients differ in how their people sign in. What a signed-in person may do is not the app's decision. A controller passes the signed-in account's id to `core`, and `core` finds the staff member or customer linked to that account and applies the access rules of the [domain model](DOMAIN_MODEL.md).

**Controllers** stay in the delivered app, as in the reference, because they shape results for pages, and each delivered app changes its pages. A controller is thin: it reads the session, parses the request, calls a use case and shapes the result.

**Validation** is the one place where the layers behave differently from the reference. There, controllers validate input and use cases trust it. Here, every use case in `core` also validates its own input and checks access, because the specification requires the packages to enforce the rules for every call. A controller that skips a check cannot weaken a rule.

## Dependency rules

1. `core` imports no framework, database library, React, or other package from this repository.
2. `postgres` imports `core`, Drizzle and the PostgreSQL driver only.
3. `ui` imports React and Radix UI only. It does not import `core` or `postgres`.
4. In a delivered app the reference's rule holds: each layer uses only layers further in, and `app` uses controllers, models and errors, never use cases, repositories or services. `app` reaches a controller through the container in `di`, as in the reference. `app` also uses `ui`.
5. Only `di` and the files in `scripts` import `postgres`.
6. `eslint-plugin-boundaries` enforces rules 4 and 5, as in the reference. The check runs in this repository's CI and ships inside the template, so each delivered app keeps it. A test in the template lints code that breaks the rules and expects the check to reject it. Rules 1 to 3 are kept by review and by each package's list of dependencies. A lint check for them is not in place yet.

## How a booking travels through the layers

1. A page in `app` asks a controller for the free times and renders the `ui` time-slot picker with them.
2. The customer confirms. A server action in `app` calls the booking controller.
3. The controller reads the session or guest details, parses the form, and calls the booking use case from `core`.
4. The use case checks access and the rules in the domain model, then saves through the appointment repository interface.
5. The `postgres` implementation writes the appointment in one transaction. The database rejects it if it overlaps another appointment.
6. The controller returns the result in the shape the page expects.

## Data

- Each delivered app has one PostgreSQL database, reached through Drizzle.
- The database itself prevents double booking. An exclusion constraint covers the staff member and the time range of every appointment that is not cancelled. The use case checks first so that it can give a clear message, and the constraint decides when two requests arrive together.
- Every use case that writes runs in one transaction. If any step fails, nothing is saved.
- Each booking request carries a key. A repeated request with the same key returns the first appointment.
- Appointment times are stored in UTC. Working hours are stored as local times and read with the business's time zone.
- The appointment tables and their migrations ship inside `postgres` as SQL files. The tables live in a PostgreSQL schema of their own, named `booking`, so their names cannot collide with a delivered app's tables. The accounts and sessions tables, and any table one client needs, belong to the delivered app and live in its `drizzle` folder.
- The two sets of migrations are recorded separately. `scripts/migrate.ts` in the delivered app applies both, the package's first.
- The appointment tables refer to an account by its id only, so a delivered app can change its accounts table freely.

## Sign-in and access

- Accounts and sessions are stored in the delivered app's database by the app's own code. No outside sign-in provider is required.
- A password is stored only as a salted scrypt hash, made with Node.js's built-in `crypto` module.
- A session is a random token in a cookie that page scripts cannot read. The database stores only a hash of the token. A session ends after 30 days or at sign-out.
- Anyone can create an account. A new account has access to nothing until a signed-in booking links it to a customer or an owner grants it staff access. Matching an email or phone number never links old guest appointments.
- Access checks happen inside the `core` use cases.
- `core` issues a random guest-link secret before booking and only accepts a secret it issued. The database stores a short-lived draft hash, then the appointment's hash after the booking commits. The URL fragment keeps the secret out of the request URL; the browser passes it to the appointment action. Guest bookings made before this feature do not get a link retroactively.

## UI package and theme

- The components are React components built on Radix UI and styled with Tailwind, in the same style as the reference's `app/_components/ui`.
- The theme is the set of CSS variables in `app/globals.css`, as in the reference: colours, fonts, spacing and corner radius. The `ui` components read the same variables as the app's own components, so one theme styles both.
- The package ships its stylesheet already built. A delivered app sets the variables and does not have to configure Tailwind for the package.
- Each component takes its visible text from a messages object, with English defaults.
- To replace a component, a page imports the app's own component instead. Each component's props are documented so that a replacement can accept the same data.

### Phase 6 UI composition

The [UI specification](UI_SPEC.md) expands what can be built from `ui` without changing the [dependency rules](#dependency-rules). Keep three responsibilities separate:

- **`ui`** provides reusable layout and navigation elements, accessible controls and feedback, and composite booking and management views. A component can own focus, disclosure and other local interactions. It receives display-ready data, current selections, messages and app-supplied actions or content. It knows no Next.js routes, sessions, staff roles, repositories or scheduling rules.
- **`template/app`** composes those parts into customer pages and a staff workspace. It supplies the default theme, links, current location, formatting, request state and recovery flow. Pages and server actions call controllers. The template demonstrates the public API and must not depend on private classes or package internals.
- **Controllers and logic packages** keep their existing responsibilities. Controllers shape results for the page. The logic packages decide availability, access and valid changes. Hiding a control is never an access check.

For example, a schedule filter can render supplied choices and a selected day. The app maps them to navigation, keeps the filter after an edit and requests the updated schedule. `core` decides whether the edit is allowed. A developer can replace the filter without rewriting the page's controller or the rule.

Review further public API proposals before implementation. Preserve existing props, messages, theme variables, stylesheet imports and defaults for compatible upgrades. New patterns work with an existing theme. Phase 6 introduces no new layer, package, dependency or required provider. Changes that require app edits follow the [major upgrade policy](#upgrades).

### Proposed UI template selection

Keep one scaffold at `template/`. Each [UI template](PRODUCT_SPEC.md#ui-template-selection-proposed) supplies app-owned customer and staff page compositions that a developer can pair independently, extend or replace. Store the selected presentation in the delivered app's configuration, with the current layout as a fallback for installations that predate selection. The owner sets it through an authorized app controller. Keep preview fixtures apart from business setup and live booking reads.

Pages pass display values and actions to optional UI components. A custom page or replacement app UI calls the app's controllers, which use the same package interfaces for eligibility, availability and confirmation. A frontend that offers earliest openings must present a specific eligible provider and time for confirmation. The appointment still belongs to one provider. The choice requires no new role or domain entity.

## Creating and deploying a delivered app

A delivered app is one Next.js application and one PostgreSQL database. It reads the database address from the `DATABASE_URL` environment variable. Sessions need no secret, because each session token is random and stored as a hash. Guest links are shown in the browser on the same origin; the app does not send notifications or need a public-address variable for them.

1. Create the project with `create-next-app` and its `--example` option pointed at the `template` folder of this repository. This copies the template, installs the packages and starts a Git repository.
2. Push it to a new repository for the client.
3. Create a database and set the environment variables.
4. Deploy. The build runs the migrations before the app starts.
5. Run `npm run db:setup -- setup.local.json <app-origin>` once. It reads the business name, time zone, currency and owner email, and optionally services, staff members and working hours. It applies the file only to an empty database, creates the owner account, and prints a one-time link for setting the owner's password.

After setup, staff change everything in the app. The setup file is not read again.

The [delivery guide](DELIVERY.md) covers Vercel and Neon. Any host that runs Next.js on Node.js with a PostgreSQL database will work. `scripts/seed.ts` and `scripts/bootstrap-owner.ts` still support the earlier sample and owner workflows.

The standalone template installs published packages. Use a fresh scaffold for the [experience checks](UI_SPEC.md#acceptance-checks); the workspace and component fixture alone cannot demonstrate what a developer receives.

## Upgrades

- A delivered app upgrades by raising a package version and deploying. New migrations run during that deploy.
- An upgrade changes nothing in the delivered app's own code, so its pages, sign-in and theme are untouched.
- A change that requires work in delivered apps is released only as a major version, with the steps written in the changelog.
- Changes to the template do not reach existing delivered apps. This is why the appointment code is in the packages.

## Tests

| Where | What is tested |
| --- | --- |
| `core` | Every use case and rule, with in-memory stand-ins for the interfaces. No database needed. |
| `postgres` | Repositories and migrations against a real PostgreSQL, including two simultaneous bookings. |
| `ui` | Browser checks for each component, including keyboard use, accessible names, copy overrides, and replacing one component. |
| `template` | Controllers and sign-in use cases in `tests/unit`, as in the reference. The lint check. Browser tests in `tests/e2e` against a disposable PostgreSQL database. |
| Whole repository | A new project created from the template installs, builds and passes its tests before any code is changed. |

## Decisions

| Topic | Decision | Same as the reference? | Reason |
| --- | --- | --- | --- |
| Layout, file naming, dependency rule | As described above | Yes | Every delivered app must be a repository like the reference. |
| Framework and language | Next.js with the App Router, TypeScript | Yes | |
| Dependency injection | ioctopus | Yes | |
| Data access | Drizzle, with migrations as SQL files | Yes | |
| Tests, lint, formatting | Vitest, eslint-plugin-boundaries, Prettier | Yes | |
| UI | Tailwind, Radix UI, theme through CSS variables | Yes | It already gives each app a theme, which the specification requires. |
| Versions | The current stable release of each tool | No. The reference pins the versions of its last update in November 2024. | Delivered apps should start on supported versions. |
| Appointment code | In npm packages | No. The reference keeps all code in the repository. | A fix must reach every delivered app through an upgrade. |
| Validation | `core` use cases validate input and check access themselves | No. The reference validates in controllers only. | The packages must enforce the rules for every call. |
| Database | PostgreSQL | No. The reference uses SQLite through libSQL. | PostgreSQL's exclusion constraints stop double booking inside the database. |
| Sign-in | In the delivered app, with session code written for this project | Partly. The reference keeps sign-in in the app too, but uses Lucia. | Lucia v3 has been deprecated by its author. |
| Monitoring | Keep the reference's instrumentation and crash-reporter interfaces. Their default implementations do nothing. Sentry is not installed. | Partly. The reference installs Sentry. | Sentry needs an account, which slows the first deployment. A delivered app can add it behind the same interfaces. |
| First-time setup | A setup command that reads a setup file | Not in the reference | A developer can prepare a client's services and hours ahead of time. |
| Creating a project | `create-next-app --example` pointed at `template` | Not in the reference | It needs no tool of our own, and it works on a folder inside a repository. |
| Hosting covered first | Vercel and Neon | The reference also deploys to Vercel | Both can be set up in minutes, which the deployment target needs. |
| Package manager | npm, with workspaces in this repository | Yes | |

### Proposed while building Phase 2

These choices were made while building the first working slice. They are proposals until the founder accepts them.

| Topic | Proposal | Same as the reference? | Reason |
| --- | --- | --- | --- |
| Name for a sign-in identity | `Account`, with an accounts repository and an `accounts` table | No. The reference calls it a user. | The [domain model](DOMAIN_MODEL.md) uses Account, because both staff members and customers can have one. |
| Signing in with | Email and password | No. The reference uses a username. | The business already holds an email for staff members and customers. |
| Password hashing | scrypt from Node.js's `crypto` module | No | It needs no dependency and no native build step on the host. |
| Sessions | A random token in a cookie, stored as a hash, valid for 30 days | No. The reference leaves this to Lucia. | Follows from the decision not to use Lucia. No session secret is needed. |
| Checking the session | In the page that needs it, through a controller | No. The reference also has a `middleware.ts`. | One check in one place is enough for the single protected page of Phase 2. Phase 3 can add that file, which Next.js now calls `proxy.ts`. |
| Names in the container | Plain names such as `'IBookAppointmentController'`, listed in `di/types.ts` | Partly. The reference maps the same names to symbols. | With plain names, ioctopus checks every binding and its list of dependencies against `di/types.ts` at compile time. |
| Theme and Tailwind setup | Tailwind 4, configured in `app/globals.css`, with no `tailwind.config.ts` | Partly. Same variables, newer setup. | Follows from using current versions. |
| Lint configuration | `eslint.config.mjs` | Partly. The reference uses `.eslintrc.json`. | Current ESLint reads only this format. |
| Appointment tables | In a PostgreSQL schema named `booking` | Not in the reference | Keeps the package's tables apart from the app's. |
| Running migrations | `scripts/migrate.ts`, run by the `build` script before `next build` | Not in the reference | A deploy applies new migrations without a separate step. |
| Sample data | `scripts/seed.ts` | Not in the reference | Lets a new deployment be tried before the setup command exists. |
| TypeScript version | 6.0, not the newest release | — | The lint tools do not support a newer one yet. |

### Proposed while building Phase 3

- Add package use cases for appointment management and business configuration; keep the Phase 2 booking API callable.
- Use shared PostgreSQL transaction locks for booking, and an exclusive lock for configuration writes. This prevents a booking from racing a working-hours or closure update. The exclusion constraint still decides booking conflicts.
- Bootstrap the first owner with an operator command; then grant staff access by an existing account ID. Sign-up email addresses are not verified and are not proof of identity.
- Limit sign-in attempts per normalized email with atomic PostgreSQL counters, without introducing an auth provider or cache service.
- Use Playwright for browser tests and keep Vitest for unit and database tests.

### Proposed package names for Phase 5

Keep the three packages separate under the [Rails release name](PRODUCT_SPEC.md#phase-5-release-naming):

- `@clearweb/rails` for `core`, the appointment rules.
- `@clearweb/rails-postgres` for `postgres`, the PostgreSQL repositories and migrations.
- `@clearweb/rails-ui` for `ui`, the optional booking components.

### Proposed while building Phase 5

- The operator command creates the account and invokes the core initializer on the same PostgreSQL transaction. The core write holds the same configuration lock as other schedule writes.
- The password link carries its secret in a URL fragment. The template stores only a hash with a 24-hour expiry and consumes it in the same transaction that sets the password. An operator can rotate an unclaimed link without reopening business setup.
