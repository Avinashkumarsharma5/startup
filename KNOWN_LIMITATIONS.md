# Known Limitations

## External integrations and deployment

- Hosted Supabase migration state is unknown; migrations and functions have not been deployed from this environment.
- Razorpay credentials, signed test events and a verified test checkout are unavailable. Payment code is not production-validated.
- Payout requests and status tracking are database-backed, but no payout processor, provider beneficiary verification or settlement reconciliation is integrated. Admins must record a real external settlement reference; status updates do not transfer funds.
- Finance totals use recorded payment and payout ledger rows. Payment capture/refund events are recorded from payment status transitions; refund totals only recognize payments marked `REFUNDED`, and partial refunds are not represented by the existing payment schema or gateway integration.
- Service prices are vendor-maintained indicative values; they do not override server-calculated booking/quotation totals.
- Document expiry alerts store only provider-entered expiry dates and labels. They do not verify documents, inspect uploaded files, or send external reminders.
- Vendor onboarding does not perform OTP or bank/IFSC verification; the form stores the supplied IFSC but makes no claim that it is valid. Uploaded files are restricted by application/storage type and extension checks but are not malware-scanned.
- The voice helper uses fixed keyword-based replies and browser speech APIs; it is not connected to an AI model.
- No SMS/email notification provider is configured.
- The PWA manifest/service worker exists, but browser install/offline behavior has not been tested.

## Product and data

- Jharkhand state/district records are seeded; authoritative block, panchayat and village data is not included.
- GPS distance matching only includes providers with saved coordinates and a 1–500 km service radius. Existing providers must set these in their dashboard. Customer coordinates are optional and stored only on a booking after explicit browser permission.
- Explicit provider declines trigger automatic reassignment; unanswered assignments do not expire automatically until a scheduler and timeout policy are configured.
- The admin booking queue loads the latest 200 bookings and requires the new migration/realtime setup.
- Contractor/team membership and workforce scheduling workflows are not implemented.
- Matching suggestions require realistic, approved provider/location data and have not been tested on hosted data.
- Services discovery is not fully DB-first.
- Support requires the new migration and role-based testing. Attachments, agent notifications, status audit history and retention automation are absent.
- Reviews can be submitted for completed bookings; moderation and abuse operations are not included.
- The existing booking states have not been expanded to the full target lifecycle, and dispute/refund workflows are incomplete.
- GST invoicing, provider KYC, admin MFA, general rate limiting, DPDP retention/deletion automation and legal review remain launch requirements.
- The 30-day ended-location purge is only a database function; no daily service-role scheduler is configured.
- Legacy shop/Puja Kits code remains separate and is not an online-paid marketplace checkout.

## Validation

- The Vite production build passes. No automated test suite is configured.
- SQL, RLS, Edge Function, Razorpay, browser-install and production-deployment behavior remain unverified; see `TESTING_REPORT.md`.
