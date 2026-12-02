# Security Report

## Implemented controls

- Supabase Auth is used for customer, worker and admin identity
- Profile roles are server-controlled by database guard/migration functions
- Vendor applications require protected admin review RPCs
- Approved worker access is checked in booking assignment RPC
- Customer-only quotation approval/rejection RPCs
- Provider-only/administrator-only quotation submission
- Live location access is limited to active booking parties
- Razorpay secret keys remain server-side
- Razorpay Checkout signatures and gateway amounts are verified server-side
- Payment webhook signatures are verified
- Payout ledger amounts are server-calculated
- Private vendor documents use signed URLs

## Critical external configuration

- Apply migrations to the hosted database
- Configure Razorpay test/live keys as Edge Function secrets
- Configure Razorpay webhook secret and endpoint
- Configure Supabase production environment variables
- Configure Google OAuth only if that provider is required

## Recommended before production

- Run dedicated RLS tests for every role
- Add server-side rate limiting for auth and lead submission
- Add payout processor/account verification
- Add audit logs for every admin mutation
- Add malware/scanning restrictions for uploaded documents
- Restrict payment webhook endpoint and rotate secrets
