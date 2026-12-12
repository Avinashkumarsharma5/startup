# Phase 1 Changelog

## Repository

- Expanded `.gitignore` coverage for generated dependencies, build output, caches, coverage, logs and environment files.
- Added Vitest test scripts and dependencies.
- Added role, authentication and quotation authorization test coverage.
- Added phase 1 audit and remediation documents.

## Security

- Verified that the latest quotation migration uses null-safe/identity-safe assignment checks.
- Documented that hosted RLS/payment verification remains blocked by missing environment access.
- Did not add, expose or rotate credentials.

## Preserved functionality

- Pandit Ji routes and booking page remain unchanged.
- Existing React/Vite application behavior and routes remain unchanged.
- No database data, migrations or destructive operations were executed.

