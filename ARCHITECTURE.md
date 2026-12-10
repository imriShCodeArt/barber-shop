# Architecture

**Status:** Draft for founder review. The structure follows from [PRODUCT_SPEC.md](PRODUCT_SPEC.md) and [DOMAIN_MODEL.md](DOMAIN_MODEL.md). The choices under [Proposed decisions](#proposed-decisions) wait for the founder's answer.

## Repository layout

One repository holds the packages and the template.

```text
packages/
  core/       Appointment rules: models, errors, use cases, interfaces
  postgres/   PostgreSQL repositories, migrations, sign-in sessions
  ui/         React booking components and the theme stylesheet
template/     The Next.js project that each delivered app starts from
```

`core` and `postgres` are the logic packages of the specification, and `ui` is the UI package. These are working names. The published names depend on the npm scope, which is not chosen yet.

The repository is an npm workspace. Inside it, the template uses the packages straight from the workspace, so a package change is tested together with the template. A delivered app installs the published versions.

## Layers

The template keeps the folders of [nikolovlazar/nextjs-clean-architecture](https://github.com/nikolovlazar/nextjs-clean-architecture). The packages supply the parts that are the same in every delivered app. The template folders hold what one delivered app adds or changes.

| Layer | From the packages | In the template |
| --- | --- | --- |
| Entities | `core`: models and errors | `src/entities`: models this client needs |
| Application | `core`: use cases, and interfaces for repositories and services | `src/application`: use cases this client needs |
| Infrastructure | `postgres`: repositories, migrations, authentication service | `src/infrastructure`: services this client needs, such as an email sender |
| Interface adapters | None | `src/interface-adapters`: controllers |
| Dependency injection | None | `di`: binds each interface to an implementation |
| Frameworks and drivers | `ui`: components and the theme stylesheet | `app`: pages, layouts, server actions, theme values |

In a new project, `src/entities`, `src/application` and `src/infrastructure` start empty. They exist so that client-specific work has an obvious place.

Controllers live in the template because they shape results for pages, and each delivered app changes its pages. A controller stays thin: it reads the session, parses the request, calls one use case and shapes the result.

There is one deliberate difference from the reference. There, controllers validate input and use cases trust it. Here, every use case in `core` validates its own input and checks access, because the specification requires the packages to enforce the rules for every call. A controller that skips a check cannot weaken a rule.

## Dependency rules

1. `core` imports no framework, database library, React, or other package from this repository.
2. `postgres` imports `core` and its database libraries only.
3. `ui` imports React only. It does not import `core` or `postgres`.
4. In the template, `app` uses controllers, `ui`, and the model and error types from `core`. It does not use use cases, repositories or `postgres`.
5. Only `di` imports `postgres`.
6. A lint check enforces rules 1 to 5. It runs in this repository's CI and ships inside the template, so each delivered app keeps it.

## How a booking travels through the layers

1. A page in `app` asks a controller for the free times and renders the `ui` time-slot picker with them.
2. The customer confirms. A server action in `app` calls the booking controller.
3. The controller reads the session or guest details, parses the form, and calls the booking use case in `core`.
4. The use case checks access and the rules in the domain model, then saves through the appointment repository interface.
5. The `postgres` implementation writes the appointment in one transaction. The database rejects it if it overlaps another appointment.
6. The controller returns the result in the shape the page expects.

## Data

- Each delivered app has one PostgreSQL database.
- The database itself prevents double booking. An exclusion constraint covers the staff member and the time range of every appointment that is not cancelled. The use case checks first so that it can give a clear message, and the constraint decides when two requests arrive together.
- Every use case that writes runs in one transaction. If any step fails, nothing is saved.
- Each booking request carries a key. A repeated request with the same key returns the first appointment.
- Appointment times are stored in UTC. Working hours are stored as local times and read with the business's time zone.
- Migrations ship inside `postgres` as versioned SQL files. A delivered app keeps migrations for its own tables in a separate folder.

## Sign-in and access

- Accounts and sessions are stored in the delivered app's database. No outside sign-in provider is required.
- `core` defines the authentication interface. `postgres` implements it with hashed passwords and database sessions. The template handles the cookie.
- Access checks happen inside the use cases, using the rules in the domain model.
- A guest link holds a random secret. The database stores only its hash.

## UI package and theme

- Components are React components. They receive data and callbacks as props and fetch nothing themselves.
- The package ships a stylesheet that reads CSS custom properties for colours, fonts, spacing and corner shapes. A delivered app sets those properties in one theme file. The template includes a default.
- Each component takes its visible text from a messages object, with English defaults.
- To replace a component, a page imports the app's own component instead. Each component's props are documented so that a replacement can accept the same data.

## Setup and deployment

A delivered app is one Next.js application and one PostgreSQL database. It reads the database address, a session secret and its public address from environment variables.

1. Create the project from the template.
2. Set the environment variables.
3. Deploy. The deploy step runs the migrations before the app starts.
4. Run the setup command once. It reads a setup file with the business name, time zone, currency and owner email, and optionally services, staff members and working hours. It applies the file only to an empty database, creates the owner account, and prints a one-time link for setting the owner's password.

After setup, staff change everything in the app. The setup file is not read again.

The hosting and database providers that the deployment guide covers first are not chosen yet.

## Upgrades

- A delivered app upgrades by raising a package version and deploying. New migrations run during that deploy.
- An upgrade changes nothing in the delivered app's own code, so its pages and theme are untouched.
- A change that requires work in delivered apps is released only as a major version, with the steps written in the changelog.
- Changes to the template do not reach existing delivered apps. This is why the template stays thin and the rules stay in the packages.

## Tests

| Where | What is tested |
| --- | --- |
| `core` | Every use case and rule, with in-memory stand-ins for the interfaces. No database needed. |
| `postgres` | Repositories and migrations against a real PostgreSQL, including two simultaneous bookings. |
| `ui` | Each component, including keyboard use. |
| `template` | A booking through the browser from start to finish, and the lint check. |
| Whole repository | A new project created from the template installs, builds and passes its tests before any code is changed. |

## Proposed decisions

| Topic | Proposal | Reason | Alternative |
| --- | --- | --- | --- |
| Database | PostgreSQL | Its exclusion constraints stop double booking inside the database. | SQLite through libSQL, as in the reference. Overlap would then be prevented in application code only. |
| Data access | Drizzle, as in the reference, with migrations kept as SQL files | Keeps the template familiar to anyone who knows the reference, and the constraint stays visible in SQL. | A plain PostgreSQL driver with hand-written queries. |
| Dependency injection | ioctopus, as in the reference | Same reason, and it runs on every Next.js runtime. | Wiring by hand in `di`. |
| Sign-in | Our own session code in `postgres` | Lucia v3, which the reference uses, has been deprecated by its author. | Another sign-in library, or an outside provider. |
| Error monitoring | Not included | Sentry, which the reference uses, needs an account, and that slows the first deployment. A delivered app can add it. | Include it, switched off until configured. |
| Controllers | In the template | They shape results for pages that each app changes. | In `core`, so that fixes reach every app. |
| UI styling | Plain CSS with custom properties | The package then works whether or not the delivered app uses Tailwind. | Tailwind and Radix, as in the reference. |
| First-time setup | A setup command that reads a setup file | A developer can prepare a client's services and hours ahead of time, and setup can be repeated on a fresh database. | A setup screen in the app. |
| Starting a project | A command that copies `template` and pins the package versions | The template is a folder in this repository, so GitHub's template feature cannot copy it directly. | A separate template repository that CI keeps in step with `template`. |
| Language and tooling | TypeScript, the current Node.js LTS, npm workspaces | Same as the reference, and one language across packages and template. | None considered. |
