# Security Policy

## Supported versions

Security fixes are applied on the latest `main` release line. Older tags are
not backported unless noted in a GitHub Security Advisory.

## Reporting a vulnerability

Please **do not** open a public issue for security reports.

Use **GitHub private vulnerability reporting** (Security → Advisories / Report a
vulnerability) for security issues. Include:

- a short description of the issue and impact
- steps to reproduce or a proof of concept if available
- affected version / commit if known

For general, non-security contact, open a **GitHub Issue**.

You should receive an acknowledgement within a few days. Please give us a
reasonable window to publish a fix before any public disclosure.

## Self-hosted deployments

Before exposing any instance beyond localhost:

- Replace every placeholder in `.env` (`JWT_SECRET`, `SUPER_ADMIN_*`,
  `FIXTURES_TOKEN`, storage keys, OAuth secrets).
- Keep `ENABLE_TEST_FIXTURES=false` (and unset `FIXTURES_TOKEN`) in production.
- Prefer HTTPS reverse proxies and rotate credentials after any leak.
