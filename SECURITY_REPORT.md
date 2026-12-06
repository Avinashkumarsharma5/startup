# Security Report

## Implemented controls in repository code

- Supabase Auth is used for customer, worker and operations identity; profile roles are database-controlled.
- Vendor approval, booking transitions, assignment, quotations and payout status use protected database operations.
- Customer review writes are limited by existing booking ownership/completion rules and database constraints.
- Support tickets/messages have owner/operations-scoped RLS; privileged queue/status/reply operations use database functions.
- Payment order IDs are persisted against the customer, booking and approved quotation. The database payment-recording function checks that association, customer, assigned provider, amount and currency.
- Razorpay Checkout signatures and webhook signatures are checked server-side; webhook event IDs have a unique constraint for idempotency.
- Payout ledger amounts are server-calculated; private vendor documents use signed URLs.
- The latest migration uses null-safe assigned-provider quotation authorization, does not mutate booking totals on quote submission, and requires active approved providers for quote and work-status actions.
- Administrator vendor-document access requests are written to `audit_logs` before signed URLs are created; document buckets remain private and storage policies restrict owner uploads by bucket-specific extension.
- Duplicate PENDING/APPROVED vendor applications are guarded under a per-account transaction lock, including status changes.
- Ended-booking live-location rows can be purged after 30 days by a service-role-only database function. A scheduler still must be configured and verified.
- The service worker caches only same-origin app shell/static resources and does not cache API/auth responses.
- Provider GPS coordinates are held in a private RLS-enabled table with no client table grants; only the security-definer matching RPC returns coarse distance, not coordinates.
- Customer GPS is opt-in and can be saved on a booking for matching; access follows existing booking-party/admin RLS. Retention and deletion policy still need to be finalized.

## Not verified

These are source-level controls only until migrations and functions are deployed and tested. No hosted database, Supabase Edge Function deployment, RLS test accounts, or Razorpay test credentials were available. Do not treat the payment path or role boundaries as production-validated.

## Critical external configuration / launch blockers

- Apply migrations in staging, test RLS and review the production migration/cutover plan before production.
- Configure and verify a daily service-role invocation of `purge_ended_booking_locations()`; the migration does not install a scheduler.
- Configure Razorpay test credentials as Edge Function secrets, run order/payment/webhook tests, and then complete gateway account/settlement setup.
- Confirm treatment of pre-existing/in-flight Razorpay orders before enabling the new order-binding requirement.
- Configure Supabase production environment variables and deploy only reviewed Edge Functions.
- Enforce administrator MFA and authentication/API rate limits.
- Extend audit coverage to all sensitive admin mutations and verify support, refund/dispute and payout operations.
- Define and implement location/data retention, deletion and privacy-consent handling; complete applicable Indian legal/compliance review.
- Confirm provider/customer location consent language and retention/deletion periods before production use.
- Add provider KYC/beneficiary validation, payout processor controls, document malware scanning, and RLS regression tests.
