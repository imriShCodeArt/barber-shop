# Changelog

All notable changes to this project are recorded in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the packages follow [Semantic Versioning](https://semver.org/). When a release requires work in delivered apps, its entry lists the upgrade steps.

## [Unreleased]

### Added

- The npm workspace, with formatting, type, lint, unit-test and database-test checks that run in CI.
- `core` package: the rules for bookable times, and use cases that list the booking options, list the free times on a day, and book an appointment for a guest customer.
- `postgres` package: the appointment tables and their migrations, repositories for the `core` interfaces, and an exclusion constraint that stops double booking inside the database.
- `template`: a Next.js app in the reference's layout with a booking page, account creation, sign-in and sign-out, dependency injection, a theme in `app/globals.css`, and a lint check that enforces the dependency rules.
- A test deployment of the template on Vercel with a Neon database, and the steps to repeat it.

### Changed

- Restarted the project as a Next.js template with pre-installed npm packages for delivering booking apps. The product specification, domain model, architecture, roadmap and contribution documents were rewritten for that purpose.

## Earlier versions

Versions 0.1.1 and 0.1.0-dev.1 belong to the earlier implementation. Their entries are in [the changelog as it was before the restart](https://github.com/imriShCodeArt/barber-shop/blob/9bae72b8c5b6939cb276d301db60a47f60062b56/CHANGELOG.md).

[Unreleased]: https://github.com/imriShCodeArt/barber-shop/compare/v0.1.1...HEAD
