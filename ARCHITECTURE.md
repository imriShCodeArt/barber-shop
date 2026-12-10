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
  ui/         Themed React booking components
template/     The project that each delivered app is created from
```

`core` and `postgres` are the logic packages of the [product specification](PRODUCT_SPEC.md), and `ui` is the UI package. These are working names. The published names depend on the npm scope, which the founder chooses before the first publication.

The repository is an npm workspace. Inside it, the template uses the packages straight from the workspace, so a package change is tested together with the template. A delivered app installs the published versions.

## A delivered app's repository

`template` has this layout, and so does every repository created from it. It is the reference's layout.

```text
app/                     Pages, components, server actions, theme (globals.css)
di/                      container.ts, types.ts, modules/
drizzle/                 Database client, this app's own schema and migrations
src/
  entities/              models/, errors/
  application/           use-cases/, repositories/, services/
  infrastructure/        repositories/, services/
  interface-adapters/    controllers/
tests/unit/              Mirrors src
```

File names follow the reference: `sign-in.use-case.ts`, `book-appointment.controller.ts`, `users.repository.interface.ts`, and a `.mock.ts` implementation beside each real one for use in tests.

## What lives where

The packages supply the appointment code, which must be the same in every delivered app. The delivered app holds everything else, in the folders where the reference has it.

| Layer | In the delivered app | From the packages |
| --- | --- | --- |
| Entities | `src/entities`: account, session and cookie models, sign-in errors | `core`: appointment models and errors |
| Application | `src/application`: sign-in, sign-up and sign-out use cases; interfaces for the users repository and the authentication service | `core`: appointment use cases; interfaces for the appointment repositories and the transaction manager |
| Infrastructure | `src/infrastructure`: users repository, authentication service, monitoring services | `postgres`: appointment repositories, transaction manager, migrations |
| Interface adapters | `src/interface-adapters`: a controller for every operation the pages use | None |
| Dependency injection | `di`: one module per area, binding each interface to an implementation from the app or from `postgres` | None |
| Frameworks and drivers | `app` and `drizzle` | `ui`: booking components |

A feature that only one client needs goes in the same folders of that client's repository, next to sign-in.

**Sign-in** stays in the delivered app, as in the reference, because clients differ in how their people sign in. What a signed-in person may do is not the app's decision. A controller passes the signed-in account's id to `core`, and `core` finds the staff member or customer linked to that account and applies the access rules of the [domain model](DOMAIN_MODEL.md).

**Controllers** stay in the delivered app, as in the reference, because they shape results for pages, and each delivered app changes its pages. A controller is thin: it reads the session, parses the request, calls a use case and shapes the result.

**Validation** is the one place where the layers behave differently from the reference. There, controllers validate input and use cases trust it. Here, every use case in `core` also validates its own input and checks access, because the specification requires the packages to enforce the rules for every call. A controller that skips a check cannot weaken a rule.

## Dependency rules

1. `core` imports no framework, database library, React, or other package from this repository.
2. `postgres` imports `core`, Drizzle and the PostgreSQL driver only.
3. `ui` imports React and Radix UI only. It does not import `core` or `postgres`.
4. In a delivered app the reference's rule holds: each layer uses only layers further in, and `app` uses controllers, models and errors, never use cases, repositories or services. `app` also uses `ui`.
5. Only `di` and the migration script import `postgres`.
6. `eslint-plugin-boundaries` enforces these rules, as in the reference. The check runs in this repository's CI and ships inside the template, so each delivered app keeps it.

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
- The appointment tables and their migrations ship inside `postgres` as SQL files. The accounts and sessions tables, and any table one client needs, belong to the delivered app and live in its `drizzle` folder.
- The appointment tables refer to an account by its id only, so a delivered app can change its accounts table freely.

## Sign-in and access

- Accounts and sessions are stored in the delivered app's database by the app's own code. No outside sign-in provider is required.
- Access checks happen inside the `core` use cases.
- A guest link holds a random secret. The database stores only its hash.

## UI package and theme

- The components are React components built on Radix UI and styled with Tailwind, in the same style as the reference's `app/_components/ui`.
- The theme is the set of CSS variables in `app/globals.css`, as in the reference: colours, fonts, spacing and corner radius. The `ui` components read the same variables as the app's own components, so one theme styles both.
- The package ships its stylesheet already built. A delivered app sets the variables and does not have to configure Tailwind for the package.
- Each component takes its visible text from a messages object, with English defaults.
- To replace a component, a page imports the app's own component instead. Each component's props are documented so that a replacement can accept the same data.

## Creating and deploying a delivered app

A delivered app is one Next.js application and one PostgreSQL database. It reads the database address, a session secret and its public address from environment variables.

1. Create the project with `create-next-app` and its `--example` option pointed at the `template` folder of this repository. This copies the template, installs the packages and starts a Git repository.
2. Push it to a new repository for the client.
3. Create a database and set the environment variables.
4. Deploy. The build runs the migrations before the app starts.
5. Run the setup command once. It reads a setup file with the business name, time zone, currency and owner email, and optionally services, staff members and working hours. It applies the file only to an empty database, creates the owner account, and prints a one-time link for setting the owner's password.

After setup, staff change everything in the app. The setup file is not read again.

The deployment guide covers Vercel for the app and Neon for the database first. Any host that runs Next.js on Node.js with a PostgreSQL database will work.

Step 1 works outside this repository only after the packages are published. Until then, the template is deployed from this repository.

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
| `ui` | Each component, including keyboard use. |
| `template` | Controllers and sign-in use cases in `tests/unit`, as in the reference. A booking through the browser from start to finish. The lint check. |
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

**Still open:** the npm scope for the published packages. It has to be registered on npm by the founder, and it is needed only when the packages are first published.
