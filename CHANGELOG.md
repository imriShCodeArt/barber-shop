# Changelog

All notable changes to this project will be documented in this file.

The project follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) conventions and intends to use [Semantic Versioning](https://semver.org/). Development releases use pre-release identifiers.

## [Unreleased]

### Added

- Guided shop setup, separate staff and customer navigation, a working-hours editor with appointment conflict links, and a read-only customer booking preview.

- Server-rendered barber shop reference app for guest and registered booking, appointment management, and staff operations, with operator setup and independent deployment commands ([#35](https://github.com/imriShCodeArt/barber-shop/issues/35)). Guest booking and amendment previews run through the presentation-independent core; the app asks for reconfirmation when terms change.

- Acceptance tests for the approved MVP workflows (issue #33). Application tests cover the use cases, including guest and registered coexistence, business isolation, authorization and time zones. PostgreSQL tests cover a failed overlapping booking, an amendment that fails after a write, and one winner among two overlapping commits. A failed change leaves the previous rows in place.

- Database tests use a private schema on a database whose name includes `test`, so adapter and end-to-end files can run together. Reset refuses any other database name. CI fails a database step when its tests were skipped.

- Appointment outcomes, secure guest retrieval and recovery, staff customer management, registered appointment history, and verified guest-record linking (issue #32). Completed, no-show and unserved keep the reserved interval and do not reopen. Guest access is one expiring, revocable grant per appointment. Linking requires verified entitlement to the whole record, rejects a conflicting identity, and leaves reservations and existing guest grants unchanged.
- Sequential multi-service booking, amendments with immutable revisions, cancellation, and phone, walk-in and other manual bookings (issue #31). Terms are rechecked at commitment. A failed amendment leaves the previous revision in place. Repeated cancellation releases no extra capacity. An immediate walk-in starts at the trusted current time. A registered booking reuses or creates that identity's linked customer and does not match an unlinked contact.
- Schedules with breaks, date-specific exceptions and business closures. Availability and booking apply those rules without reserving a slot. Ordinary edits that would invalidate a confirmed booking are rejected; a disruption is recorded immediately and the affected confirmed appointments can be listed without customer details (issue #30). Overlapping occupancy stays one booking, including concurrent attempts. Nonexistent and ambiguous local times are rejected.
- Business setup, staff access, workers, service categories and effective price/duration, plus customer registration, sign-in, sign-out and account recovery (issue #29). Registration grants no staff access. Catalog edits do not change agreed bookings. Guest booking remains available.

## [0.1.1] - 2026-12-08

### Added

- Booking vertical slice: configure a business, list availability without reserving capacity, persist occupancy on book, and enforce staff authorization (issue #27). Weekly hours only; exceptions, amendments and the concurrency matrix remain Phase 4.

- CI on pull requests to `main`, unit/integration/e2e test entry points, secret-handling notes, and an independent per-instance deploy workflow (issue #26). No production host.

- Monorepo packages, PostgreSQL 16 migrations, synthetic fixtures and documented local development commands (issue #25). No HTTP/UI kit yet.

- Proposed confirming the ARCHITECTURE.md decision-log format and recording accepted Phase 2 decisions there (issue #7). No ADR template.

- Monorepo layout, TypeScript/Node and PostgreSQL defaults, and a library-style core (issue #4). No toolchain is installed in this change.

- Persistence, concurrency and authentication semantics: one transactional SQL store per deployment, unit-of-work overlap/revision/idempotency, and local identity with hashed guest grants.

- Proposed independent repeating deployments as the MVP tenancy model, with Business as the isolation boundary and hosted multi-tenancy deferred.

- Customization and extension points in ARCHITECTURE.md: core behavior versus configuration versus adapters, optional UI, and a two-app reuse example.

- Conceptual module map in ARCHITECTURE.md: responsibilities, public contracts, dependency direction and cross-module coordination.

- Registered customer accounts alongside guest booking: optional Customer–UserIdentity association, personal appointments and verified guest record linking (UC-14–16).

- Project governance and decision-making policy.
- Changelog for tracking notable changes.
- AI agent contribution guidelines (`AGENTS.md`).
- Initial product and architecture documentation structure and ADR template.
- Detailed assumption-driven MVP use cases, including workflow exceptions and acceptance criteria.
- Business initialization, worker management and secure appointment retrieval use cases.
- Documentation source-of-truth hierarchy and proposal acceptance rules.
- Concise conceptual domain model covering sequential services, scheduling, access and appointment lifecycle.
- Worker-specific service terms, schedule exceptions and closures, optional service categories, and amendment revisions with preserved agreed history.

### Changed

- Recorded founder acceptance of the architecture decision-log format.
- Recorded founder acceptance of the monorepo layout and TypeScript/Node + PostgreSQL stack.
- Recorded founder acceptance of persistence, concurrency and authentication.
- Recorded founder acceptance of independent repeating deployments.
- Recorded founder acceptance of customization and extension points.
- Recorded founder acceptance of the conceptual module map.
- Recorded founder acceptance of the MVP baseline and domain boundaries.

- Proposed MVP domain boundaries and bounded contexts in DOMAIN_MODEL.md. Withdrew evaluation of the experimental `draft` branch.
- Completed the draft MVP scenario review; proposed manual disruption handling, minimal customer management, guest access recovery and basic booking policies; retained advanced automation outside MVP.

- Expanded the milestone roadmap from product definition through architecture, MVP delivery, adoption and optional post-MVP initiatives.

- Consolidated product and technical documentation into PRODUCT_SPEC.md, DOMAIN_MODEL.md and ARCHITECTURE.md; retained prior detailed specifications in Git history.

- Clarified the experimental `draft` branch and the protected, founder-led contribution workflow.
- Linked GitHub Issues, Discussions, and the documentation index from the README.
- Updated the security policy with the enabled private vulnerability reporting channel.
- Updated the project specification to reflect established governance.
- Adopted an assumption-driven initial MVP approach; deferred external research until a usable MVP exists.
- Reconciled MVP customer scope, scheduling concurrency, cancellation and immediate walk-in behavior, discovery assumptions and roadmap progress.

This is not a production-ready framework release.

## [0.1.0-dev.1] - 2026-12-06

### Added

- Initial project specification, vision, and development roadmap.
- Apache 2.0 license.
- Contribution guidelines, code of conduct, and security policy.
- Issue and pull request templates.
- Repository documentation and initial open-source project infrastructure.

This is a pre-implementation milestone, not a production-ready framework release.

[Unreleased]: https://github.com/imriShCodeArt/barber-shop/compare/v0.1.1...HEAD
[0.1.1]: https://github.com/imriShCodeArt/barber-shop/compare/v0.1.0-dev.1...v0.1.1
[0.1.0-dev.1]: https://github.com/imriShCodeArt/barber-shop/releases/tag/v0.1.0-dev.1
