# Known Limitations

## External integrations

- Razorpay credentials are not configured in the repository
- Supabase migrations have not been applied from this environment without production database credentials
- Supabase Edge Functions have not been deployed from this environment without credentials
- Webhook delivery and real payment capture cannot be tested locally

## Product limitations

- Worker discovery is available if approved, available Supabase profiles exist
- Admin assignment UI requires real approved worker data
- Payout status is ledger-only until an external payout processor is integrated
- No SMS or email notification provider is configured
- Ratings/reviews UI and seed reviews are not fabricated
- Support tickets remain application/database dependent until a support table workflow is deployed
- Exact geographic districts/blocks are operational data, not a bundled authoritative location dataset

## Data migration

Existing old content and public assets were removed from the working product. Historical data is not exported or migrated without database backup and explicit production review.
