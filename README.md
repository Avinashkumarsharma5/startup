# Sanskaraa Services

## Overview

An Indian local-services marketplace powered by Sanskaraa. It connects customers with verified electricians, plumbers, painters, carpenters, Rajmistri, labour teams, contractors and Pandit Ji profiles.

The platform uses React/Vite, Supabase Auth/Postgres/Storage/Realtime, Supabase Edge Functions and Razorpay.

## Core features

- Customer worker search and hierarchical Jharkhand-first location fields
- Individual worker and contractor onboarding
- Admin review and approval of worker applications
- Admin-approved worker assignment
- Location-aware provider suggestions with admin-controlled assignment
- Opt-in nearby search using district/block/panchayat/village filters, server-side distance calculation and provider-declared travel radius
- Admin booking queue with new-request notifications, provider acceptance, assignment history, reassignment and automatic rematching after a decline
- Fixed-price and inspection/quotation booking modes
- Customer quotation approval/rejection
- Razorpay order binding, server-side checkout verification and idempotent webhook handling (not yet production-validated)
- Worker and contractor dashboards
- Booking status transitions and live location sharing
- Pandit Ji service discovery and booking
- Completed-booking review submission
- Supabase-backed support tickets and operations queue
- Installable PWA foundation with static app-shell caching
- Notifications, leads, customer profile and admin dashboards
- Payout ledger with server-calculated 15% platform commission
- Vendor earnings and completed-job reports, safe payment history, payout requests and settlement tracking
- Provider service prices, working hours, leave calendar, profile completion and document-expiry reminders
- Admin finance analytics for GMV, net payment volume, commission revenue, refunds, payment/payout liabilities, conversion, cancellations, provider performance and district operations

## Local development

```bash
npm install
cp .env.example .env.local
npm run dev
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local`.

For email confirmation and password recovery, configure Supabase Authentication URL settings with the production site URL and these redirect paths for both local development and the deployed origin: `/auth` and `/reset-password`. Production email delivery requires a configured SMTP provider. Enable Google under Authentication providers and add the Supabase OAuth callback URL shown in the Supabase dashboard to the Google OAuth client.

The post-login mobile-number step currently stores a contact number and does not verify ownership by SMS. Enable a Supabase-supported SMS provider and implement/verify the phone-change OTP flow before treating phone numbers as verified.

## Supabase setup

Never use `supabase db reset` on an existing project.

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
npx supabase functions deploy payment-create-order --project-ref YOUR_PROJECT_REF
npx supabase functions deploy payment-verify --project-ref YOUR_PROJECT_REF
npx supabase functions deploy payment-webhook --project-ref YOUR_PROJECT_REF
```

Set Edge Function secrets:

```bash
npx supabase secrets set RAZORPAY_KEY_ID=YOUR_RAZORPAY_KEY_ID
npx supabase secrets set RAZORPAY_KEY_SECRET=YOUR_RAZORPAY_KEY_SECRET
npx supabase secrets set RAZORPAY_WEBHOOK_SECRET=YOUR_RAZORPAY_WEBHOOK_SECRET
```

The repository currently includes migrations through `20261206000300_security_authorization_hardening.sql`. Review the migration inventory, apply to staging first, and verify migration/RLS/function behavior before production. Hosted migration state is not known.

The security hardening migration fixes quotation authorization and premature booking-total updates, blocks duplicate active vendor applications, audits administrator vendor-document access, and provides a service-role-only location cleanup function. The cleanup function is not scheduled automatically: configure and verify a daily service-role invocation before relying on its 30-day retention behavior.

Configure the Razorpay webhook URL:

`https://YOUR_PROJECT_REF.supabase.co/functions/v1/payment-webhook`

## Deployment

The Vite app is compatible with Vercel. Set the two `VITE_SUPABASE_*` variables in the Vercel project and deploy the `feature/local-services-marketplace` branch.

Razorpay credentials and a verified production Razorpay account are external requirements. The current payment changes have not been exercised against a Razorpay test account; do not enable live payments until the launch checklist is complete.

## Testing

```bash
npm run test:run
npm run build
```

Phase 2 also provides:

- `npm run lint`
- Centralized brand configuration at `src/config/brand.js`
- Centralized service categories at `src/config/services.js`
- Public marketplace, construction and information routes

The Vitest suite covers role normalization, authentication error mapping and source-level guards in the latest quotation authorization migration. Live Supabase RLS, Edge Function, Razorpay and browser deployment tests require external credentials and staging resources.

## Security notes

- Supabase publishable keys are browser-visible by design
- Razorpay secrets remain in Supabase Edge Function secrets
- Booking, vendor, role and payout mutations use protected RPCs
- Provider payment history uses a restricted RPC that omits gateway identifiers and signatures
- Payout requests are only created for completed, paid bookings; an admin must record an external settlement reference before marking one paid
- Payment verification compares signatures, order IDs and server-side amounts
- RLS protects customer/provider/admin data boundaries

See `SECURITY_REPORT.md`, `TESTING_REPORT.md`, `KNOWN_LIMITATIONS.md` and `PRODUCTION_LAUNCH_CHECKLIST.md`.
