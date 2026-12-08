# Agent Guidelines

Read [PRODUCT_SPEC.md](PRODUCT_SPEC.md), [DOMAIN_MODEL.md](DOMAIN_MODEL.md), [ARCHITECTURE.md](ARCHITECTURE.md), [ROADMAP.md](ROADMAP.md) and [CONTRIBUTING.md](CONTRIBUTING.md). `main` is authoritative. Do not recreate an experimental prototype branch, or copy one into `main`, without an explicit founder decision.

- Work from an issue or explicit maintainer request; discuss substantial scope, public API and architecture decisions first.
- Product scope and behavior govern domain and architecture. Surface conflicts and update affected docs together. Record significant decisions in `ARCHITECTURE.md`; only the founder accepts them. No upfront external research required.
- Keep changes focused, UI-independent and compatible with an independently usable open core. Prefer documented extension points.
- Verify scheduling consistency, authorization, privacy, accessibility and localization. Use synthetic test data; never commit secrets or personal data. Preserve licensing and attribution.
- Do not invent commands, dependencies, decisions or test results. Run documented checks when available; explain limitations.
- Submit a focused PR from the latest `main` or a fork; describe validation and update relevant docs/changelog. The founder alone accepts and merges PRs, normally by squash merge. Never bypass branch protections or merge on the founder's behalf.

Follow [GOVERNANCE.md](GOVERNANCE.md), [SECURITY.md](SECURITY.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
