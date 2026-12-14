# Agent Guidelines

Read [PRODUCT_SPEC.md](PRODUCT_SPEC.md), [DOMAIN_MODEL.md](DOMAIN_MODEL.md), [ARCHITECTURE.md](ARCHITECTURE.md), [ROADMAP.md](ROADMAP.md), [PROJECT_MANAGEMENT.md](PROJECT_MANAGEMENT.md) and [CONTRIBUTING.md](CONTRIBUTING.md) before changing anything.

## What this project is

A Next.js template and a set of npm packages for delivering booking apps to appointment-based businesses. Each client gets a delivered app created from the template. The packages carry what must be the same in every delivered app.

## Rules

- Work from a Ready issue in [Project #9](https://github.com/users/imriShCodeArt/projects/9) or an explicit request from the founder; follow the project management workflow and preserve the small documentation fix exception. Raise changes to scope, a package's public API or the architecture before making them.
- The product specification governs the domain model and the architecture. If they conflict, say so and update the affected documents together.
- Only the founder accepts a decision. Mark anything you propose as proposed, and do not record it as accepted.
- Put each change where [CONTRIBUTING.md](CONTRIBUTING.md#where-a-change-belongs) says it belongs. Booking rules go in a logic package, never in the template or the UI package.
- Keep to the [dependency rules](ARCHITECTURE.md#dependency-rules). Do not work around the lint check.
- The template keeps the folder layout, file naming and tools of [nikolovlazar/nextjs-clean-architecture](https://github.com/nikolovlazar/nextjs-clean-architecture). Differences need a recorded [decision](ARCHITECTURE.md#decisions). Do not copy code from that repository, because it has no licence.
- A package change must not require edits in delivered apps unless it is released as a major version with upgrade steps.
- Do not invent commands, dependencies, decisions or test results. Run the documented checks when they exist, and say what you could not check.
- Use made-up data in tests and examples. Never commit secrets, `.env` files or personal data.
- Submit a focused pull request and describe how you checked it. Never merge on the founder's behalf or bypass branch protection.

Follow [GOVERNANCE.md](GOVERNANCE.md), [SECURITY.md](SECURITY.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
