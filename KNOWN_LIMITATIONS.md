# Known Limitations

## External integrations and deployment

- Hosted Supabase migration state is unknown; migrations and functions have not been deployed from this environment.
- Razorpay credentials, signed test events and a verified test checkout are unavailable. Payment code is not production-validated.
- Payout status is ledger-only; no payout processor or settlement reconciliation is integrated.
- No SMS/email notification provider is configured.
- The PWA manifest/service worker exists, but browser install/offline behavior has not been tested.

## Product and data

- Jharkhand state/district records are seeded; authoritative block, panchayat and village data is not included.
- Contractor/team membership and workforce scheduling workflows are not implemented.
- Matching suggestions require realistic, approved provider/location data and have not been tested on hosted data.
- Services discovery is not fully DB-first.
- Support requires the new migration and role-based testing. Attachments, agent notifications, status audit history and retention automation are absent.
- Reviews can be submitted for completed bookings; moderation and abuse operations are not included.
- The existing booking states have not been expanded to the full target lifecycle, and dispute/refund workflows are incomplete.
- GST invoicing, provider KYC, admin MFA, general rate limiting, DPDP retention/deletion automation and legal review remain launch requirements.
- Legacy shop/Puja Kits code remains separate and is not an online-paid marketplace checkout.

## Validation

- The Vite production build passes. No automated test suite is configured.
- SQL, RLS, Edge Function, Razorpay, browser-install and production-deployment behavior remain unverified; see `TESTING_REPORT.md`.
