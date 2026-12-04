# Security Report

## Implemented controls in repository code

- Supabase Auth is used for customer, worker and operations identity; profile roles are database-controlled.
- Vendor approval, booking transitions, assignment, quotations and payout status use protected database operations.
- Customer review writes are limited by existing booking ownership/completion rules and database constraints.
- Support tickets/messages have owner/operations-scoped RLS; privileged queue/status/reply operations use database functions.
- Payment order IDs are persisted against the customer, booking and approved quotation. The database payment-recording function checks that association, customer, assigned provider, amount and currency.
- Razorpay Checkout signatures and webhook signatures are checked server-side; webhook event IDs have a unique constraint for idempotency.
- Payout ledger amounts are server-calculated; private vendor documents use signed URLs.
- The service worker caches only same-origin app shell/static resources and does not cache API/auth responses.

## Not verified

These are source-level controls only until migrations and functions are deployed and tested. No hosted database, Supabase Edge Function deployment, RLS test accounts, or Razorpay test credentials were available. Do not treat the payment path or role boundaries as production-validated.

## Critical external configuration / launch blockers

- Apply migrations in staging, test RLS and review the production migration/cutover plan before production.
- Configure Razorpay test credentials as Edge Function secrets, run order/payment/webhook tests, and then complete gateway account/settlement setup.
- Confirm treatment of pre-existing/in-flight Razorpay orders before enabling the new order-binding requirement.
- Configure Supabase production environment variables and deploy only reviewed Edge Functions.
- Enforce administrator MFA and authentication/API rate limits.
- Add auditable admin mutation history and verify support, refund/dispute and payout operations.
- Define and implement location/data retention, deletion and privacy-consent handling; complete applicable Indian legal/compliance review.
- Add provider KYC/beneficiary validation, payout processor controls, document malware scanning, and RLS regression tests.
