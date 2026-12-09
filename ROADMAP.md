# Roadmap

**Status:** Proposed milestone plan. Sequence and completion criteria guide planning, not release-date commitments. Product scope is defined in [PRODUCT_SPEC.md](PRODUCT_SPEC.md); decisions remain subject to founder review.

## Strategic objectives

1. Build an independently usable, reliable Apache-2.0 framework for appointment-based applications.
2. Prove reusability through two independently branded reference applications and a reproducible developer workflow.
3. Expand business capabilities and developer tooling after the core works; develop optional commercial App Factory services separately.

## Phase 1 — Product and domain definition (complete)

- [x] Establish repository, governance and initial project scope.
- [x] Draft MVP use cases, essential business rules and conceptual domain model.
- [x] Draft scenario and exception review across setup, booking, arrival, service delivery, outcomes and disruptions; propose MVP/deferred classification ([#3](https://github.com/imriShCodeArt/barber-shop/issues/3), [#5](https://github.com/imriShCodeArt/barber-shop/issues/5)).
- [x] Review proposed model and policy decisions (including registered customer access/linking, guest access/recovery, operational exceptions and booking rules); record founder acceptance of aligned scope and model ([#2](https://github.com/imriShCodeArt/barber-shop/issues/2), [#19](https://github.com/imriShCodeArt/barber-shop/issues/19)).

**Exit:** Concise, internally consistent MVP scope, use cases, essential acceptance checks and domain model; remaining non-blocking questions identified. No upfront external research gate.

## Phase 2 — Domain decomposition and architecture (complete)

- [x] Identify domain boundaries and responsibilities; validate them against MVP workflows ([#52](https://github.com/imriShCodeArt/barber-shop/issues/52)).
- [x] Define module responsibilities, public contracts, dependencies and customization/extension points ([#6](https://github.com/imriShCodeArt/barber-shop/issues/6), [#8](https://github.com/imriShCodeArt/barber-shop/issues/8)).
- [x] Select deployment/tenancy model, persistence and concurrency strategy, authentication integration, technology stack and repository structure; record decisions in [ARCHITECTURE.md](ARCHITECTURE.md) ([#4](https://github.com/imriShCodeArt/barber-shop/issues/4), [#7](https://github.com/imriShCodeArt/barber-shop/issues/7)).

**Exit:** Accepted architecture supports all MVP workflows and independent app customization, with explicit consistency and authorization boundaries.

## Phase 3 — Engineering foundation (complete)

- [x] Set up repository/package structure, local development, builds, configuration, persistence/migrations and reproducible test fixtures.
- [x] Establish CI checks, automated unit/integration/end-to-end tests, secret handling and deployment workflow.
- [x] Deliver a minimal reference-app vertical slice through business configuration, availability and booking, including persistence and authorization.

**Exit:** Reproducible development workflow and a tested end-to-end slice; no production-ready release claim.

## Phase 4 — Core MVP implementation

- [x] Implement business setup and staff access, service categories/catalog, worker eligibility and effective price/duration.
- [x] Implement schedules, exceptions, closures, availability and atomic conflict prevention.
- [x] Implement sequential multi-service bookings, amendments/revision history, cancellation, walk-ins/manual bookings, appointment outcomes, secure guest retrieval/recovery and minimal staff customer management.
- [x] Implement customer registration/authentication, personal appointment access and secure guest record linking (UC-14/15/16).
- [x] Implement remaining approved Phase 1 workflows; add acceptance tests as each workflow is built.

**Exit:** All accepted MVP use cases pass functional tests, including concurrency, failed amendments, schedule conflicts, time zones, authorization and data isolation. Core logic remains independent of presentation.

## Phase 5 — Reference applications and MVP validation

- [ ] Complete and deploy the barber shop app: customer booking/management and staff operations; verify accessibility, localization and responsive behavior.
- [ ] Collect feedback once a usable app exists; fix core defects and refine priorities without automatically expanding scope.
- [ ] Build and deploy a second independently branded application using the same public core interfaces without source modifications; choose its business type during planning.
- [ ] Document integration, configuration, extension, testing and deployment; measure development effort and developer experience against equivalent bespoke functionality.

**Exit:** Two usable, distinct reference apps built on the same core, with reproducible instructions and evidence of reuse. Mark the open-source MVP milestone complete only after these checks.

## Phase 6 — Open-source stabilization and adoption

- [ ] Resolve release-blocking defects; verify security, accessibility, performance, backup/restore and operational reliability for the supported deployment model.
- [ ] Publish versioned packages or documented distribution, public APIs, examples, migration guidance and release notes; establish maintenance and compatibility policy.
- [ ] Gather developer/community feedback and prioritize improvements. Publish a stable release when the founder accepts the quality and support criteria.

**Exit:** A supported release that external developers can independently adopt, deploy and maintain. This milestone is separate from initial MVP validation.

## Phase 7 — Post-MVP business capabilities and ecosystem

Candidate extensions, prioritized by feedback and business value; not MVP requirements:

- Transactional notifications/reminders, then consent-aware rebooking invitations and customer retention.
- Payments, customer management, analytics, loyalty and marketing automation.
- More advanced scheduling and policies: multi-worker/parallel services, shared resources, locations, recurring appointments, waitlists and other deferred product capabilities.
- Developer tooling: templates, scaffolding, integration adapters, extension APIs, better onboarding and AI-agent-friendly workflows.

**Exit:** Each extension has its own scoped use cases, compatibility criteria and tests; core remains usable without optional extensions.

## Phase 8 — Commercial App Factory (separate initiative)

Explore automated app generation, branding/configuration workflows, deployment automation and managed services built on the open core. Validate demand, commercial model and delivery approach before committing to implementation. Proprietary services are optional; the open-source framework must remain independently usable and deployable. No commercial launch or revenue commitment is implied by this roadmap.

## Ecosystem characterization (proposal)

[Ecosystem Characterization](https://github.com/imriShCodeArt/barber-shop/issues/73) builds on the accepted MVP and existing barber shop app. It does not reopen completed phases. If the founder accepts the [product proposal](PRODUCT_SPEC.md#ecosystem-characterization-proposal), the default starter, packages and DX are part of the ecosystem release rather than Phase 7 candidates; advanced tooling remains optional. Existing phase and release criteria are not superseded by this proposal.

1. Review the [product characterization](https://github.com/imriShCodeArt/barber-shop/issues/74); record founder decisions on first-release coverage and evidence.
2. Record accepted [Clean Architecture boundaries](https://github.com/imriShCodeArt/barber-shop/issues/75) and the incremental migration from the current app and packages.
3. Implement scoped changes to [Core](https://github.com/imriShCodeArt/barber-shop/issues/76), [Adapters](https://github.com/imriShCodeArt/barber-shop/issues/77), the [Next.js starter](https://github.com/imriShCodeArt/barber-shop/issues/78), [React components](https://github.com/imriShCodeArt/barber-shop/issues/79) and [CI guardrails](https://github.com/imriShCodeArt/barber-shop/issues/80). Keep the barber shop app working throughout.
4. Use the existing [second-app](https://github.com/imriShCodeArt/barber-shop/issues/38) and [reuse/DX](https://github.com/imriShCodeArt/barber-shop/issues/39) work to demonstrate independent deployment and maintenance without changing Core. Stable release readiness remains separately tracked in [#40](https://github.com/imriShCodeArt/barber-shop/issues/40).

## Planning rules

Derive weekly goals from the current phase and its exit criteria. Use issues for actionable work, PRs for changes and concise specification/architecture updates for decisions. Prefer working tested increments over additional documentation. Review this roadmap at milestone boundaries.
