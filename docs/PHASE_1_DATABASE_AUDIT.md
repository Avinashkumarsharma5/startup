# Phase 1 Database Audit

## Scope

The migration directory was reviewed chronologically for tables, RLS, RPCs, triggers and constraints. The hosted database was not accessible, so this document does not claim that migrations match a live schema.

## Migration inventory

The repository contains migrations from the initial schema through `20261206000300_security_authorization_hardening.sql`. Existing topics include:

- Profiles and role management
- Vendor applications and vendor profiles
- Services and bookings
- Quotations
- Live locations
- Reviews
- Notifications
- Leads
- Payments and payout ledger
- Jharkhand location hierarchy
- Assignment history and rematching
- Support tickets
- Provider pricing, availability and finance reporting

## Critical quotation finding

The old migration `20261202000200_booking_quotations.sql` compared `b.provider_id <> auth.uid()` without an explicit NULL condition. The later migration `20261206000300_security_authorization_hardening.sql` replaces the function and uses `b.provider_id is distinct from actor`, then explicitly rejects a null provider and requires an active approved provider. The root authorization issue is therefore already addressed in the newest source migration.

## Security controls

- Sensitive mutation operations use protected RPCs.
- Booking transitions are centralized.
- Quotation submission requires the assigned provider or an authorized admin.
- Provider submissions require an approved active provider.
- Closed and non-inspection bookings are rejected.
- Quotation item count and notes length are constrained.
- Live locations are restricted to eligible booking parties.
- Payout/report RPCs separate provider and operations access.

## Database risks

| Priority | Risk | Status |
|---|---|---|
| P0 | Actual live migration drift unknown | Blocked by no hosted database access |
| P0 | RLS policies not tested with real role identities | Blocked by no test environment |
| P1 | Migration order on an existing deployment could differ | Apply to staging and compare first |
| P1 | Service-role cleanup function has no automatic scheduler | Operational setup required |
| P2 | A pre-existing null provider/quote state needs data review | Do not execute destructive updates |
| P2 | In-flight payment orders need cutover review | Documented in existing launch reports |

## Deployment instruction

Do not run `db reset`, destructive SQL or production pushes. Apply to staging, test migrations and snapshot RLS behavior before a production deployment.

