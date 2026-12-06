# Agent Guidelines

## Project context

This repository is an Apache-2.0 open-source framework for appointment-based web applications. Read `PROJECT_SPEC.md`, `ROADMAP.md`, `CONTRIBUTING.md`, and `GOVERNANCE.md` before working. The project is in the definition and architecture phase; do not assume a technology stack, package structure, or development commands have been established.

## Working rules

- Start from an existing issue or a clearly defined maintainer request. Discuss substantial scope, architecture, and public API changes before implementation.
- Keep changes focused and preserve independent use of the open core. Separate domain logic from presentation; prefer documented extension points over application-specific changes to the core.
- Treat business assumptions as proposals until validated. Record significant architecture decisions as ADRs for maintainer review.
- Do not invent dependencies, commands, capabilities, test results, or project decisions. Use the actual repository configuration and document any checks that could not be run.
- Consider authorization, scheduling consistency, accessibility, localization, and privacy. Use synthetic test data; never commit credentials or personal data.
- Preserve applicable license and attribution notices. Follow `SECURITY.md` for suspected vulnerabilities and `CODE_OF_CONDUCT.md` for community behavior.

## Change delivery

Work on a focused branch or fork. Add relevant tests and documentation once the toolchain exists; report validation results and compatibility implications in the pull request. Update `CHANGELOG.md` for notable changes. Never bypass branch protection or merge into `main` on behalf of the founder. Final acceptance and merge authority remain with the repository owner.
