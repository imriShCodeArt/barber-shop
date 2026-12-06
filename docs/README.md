# Documentation

This index organizes the product definition and architecture work. The [project specification](../PROJECT_SPEC.md) defines the current scope; the [roadmap](../ROADMAP.md) defines planned milestones.

## Product

- [Domain discovery](product/DOMAIN_DISCOVERY.md) — generic appointment workflows and working assumptions.

- [Domain model](product/DOMAIN_MODEL.md)
- [Functional requirements](product/FUNCTIONAL_REQUIREMENTS.md)
- [Use cases](product/USE_CASES.md)

## Architecture

- [Architecture overview](architecture/OVERVIEW.md)
- [Module boundaries](architecture/MODULE_BOUNDARIES.md)
- [Architecture decision records](architecture/adr/README.md)

Product and architecture documents are proposals or placeholders until approved. Develop the initial MVP from generic workflows and explicit working assumptions; upfront external research is not required. Use issues and discussions to refine proposals. Record accepted decisions only after founder review. The experimental `draft` branch may inform proposals but does not establish architecture.

## Source of truth and change control

The following order applies to product and technical specifications, from scope to implementation detail:

1. [PROJECT_SPEC.md](../PROJECT_SPEC.md) — product vision, scope, boundaries and success criteria.
2. [USE_CASES.md](product/USE_CASES.md) — observable workflows, working assumptions and acceptance criteria. [DOMAIN_DISCOVERY.md](product/DOMAIN_DISCOVERY.md) is supporting context, not a competing requirements baseline.
3. [FUNCTIONAL_REQUIREMENTS.md](product/FUNCTIONAL_REQUIREMENTS.md) — traceable, testable requirements derived from accepted scope and use cases.
4. [DOMAIN_MODEL.md](product/DOMAIN_MODEL.md) — domain entities, relationships, lifecycle rules and invariants.
5. [Architecture overview](architecture/OVERVIEW.md), [module boundaries](architecture/MODULE_BOUNDARIES.md), and accepted [ADRs](architecture/adr/README.md) — technical decisions consistent with upstream product specifications.

Downstream documents must conform to accepted upstream specifications. If an inconsistency appears, raise it and update affected documents together; do not silently choose a conflicting interpretation. The README summarizes scope and the roadmap tracks progress; neither overrides the specification. Governance, contribution, security and conduct policies govern their own subject areas and are not superseded by product documents.

A merged PR may publish a proposal without accepting its business or architectural decisions. The founder explicitly accepts or rejects proposals; record status and a decision reference in the affected document or linked ADR/issue. Approval of a proposal for implementation does not imply market validation. A checked roadmap drafting task means the document exists, not that its contents are accepted or implemented.
