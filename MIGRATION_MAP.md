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
- `20261206000100_location_matching_assignment_workflow.sql` adds opt-in coordinate/radius search with locality filters, private provider coordinates, automatic initial assignment, assignment history, admin reassignment, provider rejection/rematching, and provider coverage RPCs.
- `20261206000200_vendor_finance_analytics.sql` adds provider service pricing, working hours and leave dates, document-expiry reminder metadata, completed-booking payout requests with admin settlement tracking, safe provider payment history, booking match availability checks, and admin-only finance analytics.
- `20261206000300_security_authorization_hardening.sql` fixes quotation authorization and premature booking-total mutation, requires active approved providers for quote/work actions, tightens live-location access and document extension policies, prevents duplicate active vendor applications, audits administrator document-access requests, and adds a service-role-only 30-day ended-location purge.

The location migration seeds state and district data only. Authoritative block, panchayat and village data must be sourced and imported separately.

## Current implementation

| Area | Supabase integration | Remaining limits |
|---|---|---|
| Authentication/profile | Supabase Auth; `profiles` is canonical and signup role is fixed to CUSTOMER. | Existing Firebase users are not imported. Google OAuth needs provider configuration. Admin MFA and authentication rate limiting are not implemented. |
| Vendor onboarding | `vendor_applications`, private document buckets, signed document URLs, protected review RPC and approved `vendor_profiles`. Approval distinguishes Pandit from other vendors. Latest migration adds database duplicate protection and logs administrator document-access requests before issuing signed URLs. | Contractor/team membership tables and workflows are not implemented. Client file checks do not replace malware scanning; a document-retention/deletion workflow is not implemented. |
| Bookings | Customer bookings use the existing `bookings` table and controlled transition RPC. Assignment is restricted to approved VENDOR/PANDIT profiles. Provider dashboard reads assigned bookings, transitions work and starts/stops authorized location sharing. | The existing booking state machine has not been extended to the full target lifecycle. Some legacy booking details remain in `notes`. |
| Locations | Customer/Pandit booking and provider onboarding use the DB-backed Jharkhand district selector. District references are nullable for compatibility. | No authoritative block/panchayat/village dataset or complete location selector is included. |
| Matching | New bookings are automatically assigned to the highest-ranked eligible provider; operations can request suggestions and manually assign/reassign before work starts. Matching considers service, exact available locality fields and declared service radius when coordinates are present. | Requires migrations and realistic provider/location data; the matching result has not been validated against hosted data. |
| Nearby search/assignment | Public search RPC filters service and locality, then calculates Haversine distance server-side when the customer opts into browser location. GPS results must fall within both the customer's selected distance and the provider's declared radius. New bookings automatically notify an eligible provider; operations can review, assign or reassign. | Providers must save valid service coordinates and a 1–500 km radius for GPS matching. District/block/panchayat/village values still need to be maintained. No scheduled timeout policy exists for providers who do not respond. |
| Assignment operations | Admin-only queue subscribes to booking changes, supports match suggestions/manual override, tracks assignment attempts, and allows reassignment before work starts. Providers can accept or decline; a decline automatically tries the next untried eligible provider and returns an unmatchable booking to the pending queue. | Requires the migration and realtime publication/configuration. Only explicit declines auto-rematch; no-response expiry needs a configured scheduler/operating policy. |
| Live location | Provider starts `watchPosition` only for an active assigned booking; customer access is scoped to the booking. Terminal bookings stop sharing, and the latest migration adds a 30-day purge function for ended-booking location rows. | HTTPS and user permission are required. Purge scheduling is not configured; verify a daily service-role invocation and finalize consent/privacy handling before production. |
| Notifications/leads | Notifications use recipient-scoped Postgres reads and Realtime; leads use protected Supabase operations. | No SMS/email provider or support-ticket notification delivery is configured. |
| Support | `/contact` routes to authenticated, Supabase-backed tickets and replies; operations has a protected queue. | Requires migration and role-based testing. Attachments, external notifications, status audit history and retention automation are not implemented. |
| Reviews | Customers can submit a 1–5 star review for completed bookings; database constraints/RLS remain authoritative. | No verified-review moderation or admin moderation workflow is included. |
| Payments | Razorpay order creation, saved order binding, signature verification, webhook verification and duplicate-event protection are implemented in Edge Function/source migrations. | No live/test credentials, deployed functions, hosted migration or real Razorpay test was available. Treat payments as unverified, not production-ready. Existing in-flight orders need a deliberate cutover review. |
| Payouts | Providers can request payout for completed, paid ledger entries; admins can track request state and record an external settlement reference. | No payout processor, provider KYC/beneficiary verification or automatic settlement reconciliation. Marking a request paid is an operations attestation, not a transfer. |
| Vendor operations | Earnings and completed-booking summaries, safe payment history, payout requests, customer reviews, service prices, weekly hours, leave dates, profile completion and expiry reminders are available in the provider dashboard. | Only expiry metadata is stored (not document contents); provider-defined prices are indicative and do not replace backend quotation/payment amounts. |
| Finance analytics | Admin-only date-filtered GMV, net payment volume, platform commission revenue, recorded refunds, payment/payout outstanding amounts, daily/weekly/monthly captured sales, conversion/cancellation rates, vendor performance and district totals. | Commission is the existing marketplace revenue model. Refund totals reflect payment rows marked `REFUNDED`; partial refund accounting and external payout reconciliation are not available in the existing schema. |
| Services/catalog | Existing service UI and Supabase catalog foundations remain. | Discovery is not fully DB-first; catalog import and verification are still needed. |
| Legacy shop/orders | Legacy shop/Puja Kits order code remains. | This is outside the marketplace payment flow and must not be mistaken for an integrated online checkout. |
| PWA | Web manifest, app icon and production-only service worker cache the same-origin app shell/assets. | Install/offline behavior has not been browser-tested; no push notifications or store app are included. |

## Migration inventory

The repository migration chain runs from `20260930000100_initial_schema.sql` through `20261001000200_role_management_and_audit.sql`, followed by the four `20261202...` marketplace migrations, the five `20261203...` migrations listed above, and the three `20261206...` matching, vendor finance, and security-hardening migrations. Hosted migration state is unknown.

## Manual setup

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in local/deployment environments. Configure Razorpay keys only as Supabase Edge Function secrets. Apply and verify migrations in staging, then deploy the Edge Functions; no migration or function deployment is claimed by this report. Provider GPS coordinates are stored in the RLS-protected `provider_service_locations` table and are not returned by the public search RPC.

For first SUPER_ADMIN bootstrap, follow the existing protected bootstrap procedure only after reviewing the deployed migration state and confirming the target Auth user.
