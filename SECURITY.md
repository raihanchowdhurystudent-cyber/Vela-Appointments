# Security Policy

## Supported Versions

| Version | Supported |
| ------- | --------- |
| 1.0.x   | Yes       |

## Environment & Credential Hygiene

- Never commit `.env`, `.env.*`, `firebase-applet-config.json`, `*.pem`, `*.key`, or service-account JSON credentials to version control.
- All SMTP credentials (`SMTP_USER`, `SMTP_PASS`) and server runtime configuration must remain strictly in server-side environment variables and never be exposed with a `VITE_` prefix.
- Client runtime configuration (`VITE_FIREBASE_*`) is injected at build time via `.env` or hosting provider environment variables (e.g., Cloudflare Pages, Vercel, Render) rather than stored in source control.
- Database security rules (`firestore.rules`) enforce email-verified ownership (`ownerUid == request.auth.uid`), immutable booking identifiers, strict schema validation, and default-deny access for unlisted paths.

## Reporting a Vulnerability

If you discover a security issue or misconfiguration:

1. Do **not** open a public GitHub issue with sensitive details or reproduction payloads.
2. Contact the project maintainer directly via the repository security advisory tab or private email.
3. Include steps to reproduce and affected files so a fix can be verified promptly.
