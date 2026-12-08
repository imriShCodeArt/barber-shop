# Architecture

**Status:** Undecided. No technology, package structure, persistence or deployment model has been accepted.

## Constraints

- Reusable business logic is independent of presentation, branding and commercial services.
- Modules expose documented interfaces; apps can consume relevant modules and integrate external services without changing the core where supported.
- Preserve scheduling consistency, authorization, data integrity, accessibility, localization and privacy.
- Support independently branded reference applications and clear developer/AI-agent integration.

## Decisions to make

| Topic | Related issue |
| --- | --- |
| Domain boundaries and bounded contexts | [#52](https://github.com/imriShCodeArt/barber-shop/issues/52), proposed in [DOMAIN_MODEL.md](DOMAIN_MODEL.md) |
| Stack, repository structure, build/test workflow | [#4](https://github.com/imriShCodeArt/barber-shop/issues/4) |
| Module responsibilities, dependencies and public contracts | [#6](https://github.com/imriShCodeArt/barber-shop/issues/6) |
| Customization and extension points | [#8](https://github.com/imriShCodeArt/barber-shop/issues/8) |
| Persistence, concurrency and authentication integration | [#22](https://github.com/imriShCodeArt/barber-shop/issues/22): registered identities, verified customer linking, guest grants, staff access and consistency per [PRODUCT_SPEC.md](PRODUCT_SPEC.md) |
| Independent deployment vs multi-tenancy | Open |

A bounded context in DOMAIN_MODEL.md does not decide a module, package, database, or API. Define development commands and quantitative reliability/performance targets when the relevant decisions are made.

## Decision log

No accepted technical decisions yet. For significant decisions, record the date, status (proposed/accepted/rejected/superseded), context, alternatives, choice, consequences and linked issue/PR here. Keep previous decisions traceable; use separate ADR files only when the decision warrants them. Founder acceptance is explicit ([GOVERNANCE.md](GOVERNANCE.md); [issue #7](https://github.com/imriShCodeArt/barber-shop/issues/7)).
