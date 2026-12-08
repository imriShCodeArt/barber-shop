# Security Policy

## Supported versions

The project is in early development and has no supported production release. A supported-version policy will be published when releases are available.

## Secrets and credentials

Do not commit production credentials, `.env` files, private keys, or personal data. `.env.example` documents local Docker Compose usernames and passwords only; those values are not a production secret store.

GitHub Actions CI starts its own PostgreSQL service and passes connection URLs as job environment variables. They are not repository secrets. If a later private host is added, store its credentials in GitHub Actions encrypted secrets or the operator's own secret manager—not in this repository.

Report leaked credentials through private vulnerability reporting below.

## Reporting a vulnerability

Do not disclose suspected vulnerabilities, credentials, or personal data in public issues, pull requests, or discussions.

GitHub private vulnerability reporting is enabled. Use [Report a vulnerability](https://github.com/imriShCodeArt/barber-shop/security/advisories/new) or open the repository's Security tab and select **Report a vulnerability** to submit a confidential report to the maintainer. This channel is for security vulnerabilities, not general community complaints. A separate security email address has not been designated.

Include the affected version or commit, the impact, and enough information to reproduce the issue safely using synthetic data. Do not access other people's data or test systems without authorization.

Allow maintainers an opportunity to investigate and coordinate a fix before public disclosure. No response-time or remediation SLA is currently offered.
