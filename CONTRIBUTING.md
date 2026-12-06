# Contributing

Thank you for contributing to the open-source appointment application framework.

## Before starting

- Read the [project specification](PROJECT_SPEC.md), [roadmap](ROADMAP.md), and [code of conduct](CODE_OF_CONDUCT.md).
- Search existing issues and pull requests to avoid duplication.
- Discuss significant features, architectural changes, and changes to public interfaces in an issue before implementing them.
- Documentation fixes and small improvements may be submitted directly as pull requests.

## Workflow

1. Fork the repository and create a focused branch from `main`.
2. Make a small, coherent change and document its purpose.
3. Add or update relevant tests and documentation. Run documented checks once available.
4. Open a pull request describing the change, rationale, validation, and compatibility implications.

## Quality expectations

Keep business logic separate from presentation, preserve independent use of the open core, and avoid unnecessary dependencies. Consider accessibility, localization, security, privacy, and scheduling consistency. Never commit credentials, real customer data, or material you cannot license.

Development commands will be documented once the toolchain is chosen. Do not assume planned functionality already exists.

## Review and licensing

Maintainers review contributions for fit, correctness, and maintainability. Submit only material you have the right to contribute. Contributions are subject to the repository's [Apache License 2.0](LICENSE). Preserve applicable attribution and notices.
