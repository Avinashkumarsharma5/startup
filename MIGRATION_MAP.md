# Sanskaraa migration map

## Migration status

The repository contains ordered migrations through `20261203000400_support_tickets.sql`. Whether any of these migrations have been applied to a hosted Supabase project has not been verified from this environment. Review the migration history and run these changes against a staging database before applying them to production. Never use `supabase db reset` against an existing project.

## Marketplace migrations

- `20261202000100_marketplace_worker_fields.sql` adds individual/contractor profile fields and availability.
- `20261202000200_booking_quotations.sql` adds quotation submission, approval and rejection boundaries.
- `20261202000300_marketplace_location_matching_payout.sql` adds locality fields, assignment matching and payout ledger.
- `20261202000400_payment_hardening.sql` adds payment events, payout status controls, notifications and Pandit-role correction.
- `20261203000100_jharkhand_location_hierarchy.sql` adds the locations master, seeds Jharkhand and its 24 districts, and adds nullable district references to bookings and provider records.
- `20261203000200_payment_order_binding.sql` persists Razorpay order-to-booking/quotation associations, adds webhook event idempotency, and hardens verified payment recording.
- `20261203000300_matching_operations_ui.sql` exposes location-aware provider suggestions to operations while retaining admin assignment controls.
- `20261203000400_support_tickets.sql` adds authenticated support tickets/messages, owner/operations RLS, operations RPCs and basic database-side rate limits.
- `20261203000500_matching_data_minimization.sql` limits matching RPC output to the provider ID and fields required to display assignment candidates.

The location migration seeds state and district data only. Authoritative block, panchayat and village data must be sourced and imported separately.

## Current implementation

| Area | Supabase integration | Remaining limits |
|---|---|---|
| Authentication/profile | Supabase Auth; `profiles` is canonical and signup role is fixed to CUSTOMER. | Existing Firebase users are not imported. Google OAuth needs provider configuration. Admin MFA and authentication rate limiting are not implemented. |
| Vendor onboarding | `vendor_applications`, private document buckets, signed document URLs, protected review RPC and approved `vendor_profiles`. Approval distinguishes Pandit from other vendors. | Contractor/team membership tables and workflows are not implemented. |
| Bookings | Customer bookings use the existing `bookings` table and controlled transition RPC. Assignment is restricted to approved VENDOR/PANDIT profiles. Provider dashboard reads assigned bookings, transitions work and starts/stops authorized location sharing. | The existing booking state machine has not been extended to the full target lifecycle. Some legacy booking details remain in `notes`. |
| Locations | Customer/Pandit booking and provider onboarding use the DB-backed Jharkhand district selector. District references are nullable for compatibility. | No authoritative block/panchayat/village dataset or complete location selector is included. |
| Matching | Operations can request available-provider suggestions; assignment remains an explicit admin action/override. Matching considers service, district and availability. | Requires migrations and realistic provider/location data; the matching result has not been validated against hosted data. |
| Live location | Provider starts `watchPosition` only for an active assigned booking; customer access is scoped to the booking. | HTTPS and user permission are required. A documented retention/deletion policy is still needed. |
| Notifications/leads | Notifications use recipient-scoped Postgres reads and Realtime; leads use protected Supabase operations. | No SMS/email provider or support-ticket notification delivery is configured. |
| Support | `/contact` routes to authenticated, Supabase-backed tickets and replies; operations has a protected queue. | Requires migration and role-based testing. Attachments, external notifications, status audit history and retention automation are not implemented. |
| Reviews | Customers can submit a 1–5 star review for completed bookings; database constraints/RLS remain authoritative. | No verified-review moderation or admin moderation workflow is included. |
| Payments | Razorpay order creation, saved order binding, signature verification, webhook verification and duplicate-event protection are implemented in Edge Function/source migrations. | No live/test credentials, deployed functions, hosted migration or real Razorpay test was available. Treat payments as unverified, not production-ready. Existing in-flight orders need a deliberate cutover review. |
| Payouts | Server-calculated commission and payout ledger/status foundations exist. | No payout processor, provider KYC/beneficiary verification or settlement reconciliation. |
| Services/catalog | Existing service UI and Supabase catalog foundations remain. | Discovery is not fully DB-first; catalog import and verification are still needed. |
| Legacy shop/orders | Legacy shop/Puja Kits order code remains. | This is outside the marketplace payment flow and must not be mistaken for an integrated online checkout. |
| PWA | Web manifest, app icon and production-only service worker cache the same-origin app shell/assets. | Install/offline behavior has not been browser-tested; no push notifications or store app are included. |

## Migration inventory

The repository migration chain runs from `20260930000100_initial_schema.sql` through `20261001000200_role_management_and_audit.sql`, followed by the four `20261202...` marketplace migrations and the five `20261203...` migrations listed above. Hosted migration state is unknown.

## Manual setup

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in local/deployment environments. Configure Razorpay keys only as Supabase Edge Function secrets. Apply and verify migrations in staging, then deploy the Edge Functions; no migration or function deployment is claimed by this report.

For first SUPER_ADMIN bootstrap, follow the existing protected bootstrap procedure only after reviewing the deployed migration state and confirming the target Auth user.
