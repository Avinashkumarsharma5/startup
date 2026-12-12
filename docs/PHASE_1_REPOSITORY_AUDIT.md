# Phase 1 Repository Audit

## Status

**PARTIALLY COMPLETED** - Source-level audit and local build verification completed. Hosted Supabase, production credentials, live browser flows and a Git checkout were not available.

## Repository overview

The application is a React 18 and Vite 7 local-services marketplace. It uses Tailwind CSS, React Router, Supabase Auth/Postgres/Realtime/Storage and Supabase Edge Functions. The source is under `startup/`.

## Technology stack

- React 18 / React DOM
- Vite 7
- Tailwind CSS 3
- React Router 6
- Supabase JavaScript client
- Supabase migrations and Edge Functions
- Razorpay Checkout integration
- Vitest and jsdom test tooling

## Feature inventory

### Existing and preserved

- Customer authentication, password reset and Google OAuth integration
- Customer search and Jharkhand location hierarchy
- Customer and vendor profiles
- Vendor application and approval workflow
- Pandit Ji discovery and booking
- Fixed-price and inspection/quotation bookings
- Provider assignment, reassignment and status transitions
- Booking quotations
- Live location sharing
- Reviews
- Notifications
- Support tickets
- Payments, payout ledger and provider finance views
- Admin dashboards, leads, users, vendors, support and analytics
- PWA manifest and service worker

## Audit findings

| Priority | Finding | Evidence / disposition |
|---|---|---|
| P0 | Hosted database and RLS behavior cannot be verified locally | Supabase access and test credentials were not provided. |
| P0 | Razorpay live/test behavior cannot be verified locally | No gateway credentials or signed test events were available. |
| P1 | Git repository status could not be inspected | The workspace root is not a Git repository, so branch and tracked-file checks could not be performed. |
| P1 | Frontend route guards are not an authorization boundary | Supabase RPCs/RLS remain the backend enforcement mechanism. |
| P2 | Large dependencies and bundle size warning | Baseline build succeeds; the main bundle is above 500 kB and should be code-split in a later phase. |
| P2 | Test infrastructure was absent in the baseline scripts | Vitest and initial unit/source tests have now been added. |
| P2 | Generated and environment artifacts need stronger ignore coverage | `.gitignore` was expanded to cover dependencies, builds, coverage, logs and environment files. |
| P1 | React Router 6 is affected by published advisories | Compatible audit fixes were applied; upgrading to React Router 7 is breaking and remains a Phase 2 decision. |
| P3 | Browserslist/Baseline metadata is stale | Build output recommends package metadata updates, but no package upgrade was required for stabilization. |

## Broken or unknown areas

- Actual Supabase migration state is unknown.
- OAuth provider settings and redirect allowlists require dashboard verification.
- SMS phone verification is not implemented.
- Production deployment variables and payment secrets are not locally verifiable.
- No live E2E authentication or role test accounts were available.

## Recommended fixes

1. Apply migrations to staging and compare database objects with migration history.
2. Run RLS tests for customer, provider, staff, admin and super-admin roles.
3. Exercise Razorpay order, verify and webhook flows using test credentials.
4. Initialize Git and create `phase-1/stabilization` if this copy is intended to be version-controlled.
5. Rotate any credential found in Git history; do not retain or copy it in reports.
6. Split large route bundles and replace stale browser metadata.

