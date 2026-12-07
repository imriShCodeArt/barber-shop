# Contributing

Thank you for contributing to the open-source appointment application framework.

## Before starting

- Read the [product specification](PRODUCT_SPEC.md), [roadmap](ROADMAP.md), [governance](GOVERNANCE.md), and [code of conduct](CODE_OF_CONDUCT.md).
- Consult [DOMAIN_MODEL.md](DOMAIN_MODEL.md) and [ARCHITECTURE.md](ARCHITECTURE.md) for current proposals.
- Search existing issues and pull requests to avoid duplication.
- Discuss significant features, architectural changes, and changes to public interfaces in an issue before implementing them.
- Documentation fixes and small improvements may be submitted directly as pull requests.

## Workflow

1. Fork the repository or, if authorized, create a focused temporary branch from the latest `main`.
2. Make a small, coherent change and document its purpose.
3. Add or update relevant tests and documentation. Run documented checks once available.
4. Open a pull request targeting `main`, describing the change, rationale, validation, and compatibility implications.
5. Address review feedback. The founder alone makes the final merge decision; squash and merge is the preferred method.
6. Once merged, delete the eligible temporary branch after verifying its changes are incorporated. Start new work from the latest `main`.

## Branches

- `main`: authoritative documentation and approved implementation; protected against direct contributions.
- `draft`: retained experimental prototype for evaluation, not a target for routine contributions or an approved architecture. Do not delete or merge it wholesale without an explicit founder decision.
- Temporary branches: focused contributions, normally removed after successful merging.

## Quality expectations

Keep business logic separate from presentation, preserve independent use of the open core, and avoid unnecessary dependencies. Consider accessibility, localization, security, privacy, and scheduling consistency. Never commit credentials, real customer data, or material you cannot license.

Development commands will be documented once the toolchain is chosen. Do not assume planned functionality already exists.

## Review and licensing

Maintainers review contributions for fit, correctness, and maintainability. The founder retains exclusive merge authority under [GOVERNANCE.md](GOVERNANCE.md). Submit only material you have the right to contribute. Contributions are subject to the repository's [Apache License 2.0](LICENSE). Preserve applicable attribution and notices.
