# Changelog

All notable changes to this project are recorded in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the packages follow [Semantic Versioning](https://semver.org/). When a release requires work in delivered apps, its entry lists the upgrade steps.

## [Unreleased]

### Fixed

- The Hebrew default now supplies progress, contact, time-zone, appointment-detail and schedule labels to the UI package, instead of leaving those controls on their English defaults.
- Staff walk-in booking and appointment actions use the active locale. English keeps the previous labels.

### Added

- A signed-in customer can save a guest appointment to their account by confirming with its private link. A matching email or phone number does not attach or reveal the visit. The appointment's price, duration, time and status stay as booked. Existing delivered apps keep working and do not show this action until they take the template update.
- The npm workspace, with formatting, type, lint, unit-test and database-test checks that run in CI.
- `core` package: the rules for bookable times, and use cases that list the booking options, list the free times on a day, and book an appointment for a guest customer.
- `postgres` package: the appointment tables and their migrations, repositories for the `core` interfaces, and an exclusion constraint that stops double booking inside the database.
- `template`: a Next.js app in the reference's layout with a booking page, account creation, sign-in and sign-out, dependency injection, a theme in `app/globals.css`, and a lint check that enforces the dependency rules.
- A test deployment of the template on Vercel with a Neon database, and the steps to repeat it.
- Customer booking with signed-in accounts, and private links for new guest bookings. Customers can view, move or cancel their own upcoming appointments.
- Business, service, staffing and hours configuration; a staff schedule with manual booking and attendance; and owner-only staff access controls.
- Sign-in attempt limits backed by PostgreSQL and Playwright checks that exercise the booking app in a browser.
- `ui` package: styled booking pickers and form, appointment details, and a staff schedule. The template supplies one theme for its pages and packaged components; apps can override component copy or replace components individually.
- A first-time setup command that initializes an empty database and issues a single-use owner password link, plus a [standalone delivery and upgrade guide](DELIVERY.md).
- Release artifacts for `@clearweb/rails`, `@clearweb/rails-postgres`, and `@clearweb/rails-ui`, with a check that installs and builds them outside the workspace.
- A responsive default customer experience across booking, accounts, authentication and appointment management, plus a schedule-first staff workspace with day navigation, settings navigation, conflict recovery and reviewed access removal.
- A complete default customer website at `/`, with business introduction, service discovery, useful booking guidance and site navigation; the guided appointment workflow now has its own `/book` route.
- The [UI specification](UI_SPEC.md) and browser checks for the untouched customer and management experience on phone and desktop.
- After owner activation, the scaffold offers Solo Practice, Team Studio and Front Desk. The saved choice changes the customer website and staff workspace. Example preview content is not written into the business. An installation with no choice keeps the original pages. Existing delivered apps do not receive this until they are created again from the template.
- Team Studio can start from a provider or a service, and both paths use the same booking review. The staff workspace opens on the shared day and can filter to the booked provider. The example shop includes Jordan, a third barber, so a beard trim is offered by only part of the team.

### Changed

- The `skeleton` branch keeps the directory layout and replaces each source directory with a readme and a placeholder. The full implementation remains on `main` at `v0.1.2`.
- Separated the strategic roadmap from implementation tracking in Project #9, added the project-management workflow, and updated dependent documentation. The previous implementation roadmap remains in [Git history](https://github.com/imriShCodeArt/barber-shop/blob/635b4ba6306fbaff83423727cd1e155893eac904/ROADMAP.md).

- Restarted the project as a Next.js template with pre-installed npm packages for delivering booking apps. The product specification, domain model, architecture, roadmap and contribution documents were rewritten for that purpose.
- The package migrations preserve existing bookings. Old guest appointments remain on the staff schedule and are not linked to accounts or given new guest links automatically.
- The template selects Node.js 24.x and installs with `legacy-peer-deps`, so Vercel can install a scaffolded app.

## Rails UI 0.2.0 - 2026-12-13

### Added

- `@clearweb/rails-ui` 0.2.0 adds customer and staff shells, page headers, panels, notices, empty states, status badges, action bars, task progress, native form controls and richer schedule composition. The additions preserve the 0.1 component props and theme tokens. An existing app receives them by installing version 0.2.0. No application source change is required.

## Rails UI 0.1.1 - 2026-12-13

### Fixed

- `@clearweb/rails-ui` sets `aria-busy` on the booking button while a submission is in progress. An existing app receives it by installing version 0.1.1. No application source change is required.

## Earlier versions

The pre-restart repository versions 0.1.1 and 0.1.0-dev.1 are not Rails package releases. Their entries remain in [the changelog as it was before the restart](https://github.com/imriShCodeArt/barber-shop/blob/9bae72b8c5b6939cb276d301db60a47f60062b56/CHANGELOG.md).

[Unreleased]: https://github.com/imriShCodeArt/barber-shop/compare/v0.1.1...HEAD
