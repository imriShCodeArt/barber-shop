# Agent Guidelines

## Project context

This repository is an Apache-2.0 open-source framework for appointment-based web applications. Read `PROJECT_SPEC.md`, `ROADMAP.md`, `CONTRIBUTING.md`, and `GOVERNANCE.md` before working. The project is in the definition and architecture phase; do not assume a technology stack, package structure, or development commands have been established.

`main` is authoritative. The `draft` branch is an experimental reference implementation, not an approved architecture or supported release. Evaluate it as evidence, but do not copy or merge its code or treat its technology choices as decisions without maintainer approval. See `docs/README.md` for the documentation structure, source-of-truth hierarchy and explicit decision acceptance rules. Follow accepted upstream specifications and surface conflicts rather than silently selecting an interpretation.

## Working rules

- Start from an existing issue or a clearly defined maintainer request. Discuss substantial scope, architecture, and public API changes before implementation.
- Keep changes focused and preserve independent use of the open core. Separate domain logic from presentation; prefer documented extension points over application-specific changes to the core.
- Document explicit business assumptions and use generic, predictable workflows to define the initial MVP. Founder approval is sufficient to proceed with the initial scope; do not make external research or user interviews a prerequisite. Verify implementation correctness through acceptance criteria and tests. Record proposed architecture decisions in `docs/architecture/adr/` using its template; only the founder can accept them.
- Do not invent dependencies, commands, capabilities, test results, or project decisions. Use the actual repository configuration and document any checks that could not be run.
- Consider authorization, scheduling consistency, accessibility, localization, and privacy. Use synthetic test data; never commit credentials or personal data.
- Preserve applicable license and attribution notices. Follow `SECURITY.md` for suspected vulnerabilities and `CODE_OF_CONDUCT.md` for community behavior.

## Change delivery

Create a focused temporary branch from the latest `main` or work in a fork. The owner normally squash-merges accepted contributions and deletes eligible temporary branches after merging. Preserve `draft` as a reference. Add relevant tests and documentation once the toolchain exists; report validation results and compatibility implications in the pull request. Update `CHANGELOG.md` for notable changes. Never bypass branch protection or merge into `main` on behalf of the founder. Final acceptance and merge authority remain with the repository owner.
