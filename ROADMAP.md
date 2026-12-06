# Roadmap

This living, non-binding roadmap follows [PROJECT_SPEC.md](PROJECT_SPEC.md). Milestones are not release-date commitments.

## Phase 1 — Definition and architecture

- [ ] Define generic MVP workflows and document working assumptions; no upfront external research is required.
- [ ] Specify use cases and functional requirements, including predictable exceptions and acceptance criteria.
- [ ] Define domain models, scheduling rules, and module boundaries.
- [ ] Select the technology stack, repository structure, persistence, and deployment approach.
- [ ] Record architecture decisions and establish development and testing workflows.

## Phase 2 — Core MVP

- [ ] Implement service configuration, staff schedules, and availability.
- [ ] Implement booking, rescheduling, cancellation, and conflict prevention.
- [ ] Establish authentication integration and access control.
- [ ] Add automated tests for domain rules, concurrency, and authorization.

## Phase 3 — Reference applications and validation

- [ ] Build a barber shop reference application.
- [ ] Build a second independently branded application without changing the core.
- [ ] Document integration, customization, testing, and deployment.
- [ ] Measure development effort and validate developer experience.
- [ ] After a usable MVP exists, consider business and developer feedback to refine assumptions and prioritize further work.

## Later exploration

Payment-provider integrations, notifications, customer management extensions, business analytics, and other reusable modules. Priorities will be refined through feedback.

Commercial generation and managed services are outside this repository's scope.
