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

## Local development

```bash
npm install
cp .env.example .env.local
npm run dev
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local`.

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

The repository currently includes migrations through `20261203000500_matching_data_minimization.sql`. Review the migration inventory, apply to staging first, and verify migration/RLS/function behavior before production. Hosted migration state is not known.

Configure the Razorpay webhook URL:

`https://YOUR_PROJECT_REF.supabase.co/functions/v1/payment-webhook`

## Deployment

The Vite app is compatible with Vercel. Set the two `VITE_SUPABASE_*` variables in the Vercel project and deploy the `feature/local-services-marketplace` branch.

Razorpay credentials and a verified production Razorpay account are external requirements. The current payment changes have not been exercised against a Razorpay test account; do not enable live payments until the launch checklist is complete.

## Security notes

- Supabase publishable keys are browser-visible by design
- Razorpay secrets remain in Supabase Edge Function secrets
- Booking, vendor, role and payout mutations use protected RPCs
- Payment verification compares signatures, order IDs and server-side amounts
- RLS protects customer/provider/admin data boundaries

See `SECURITY_REPORT.md`, `TESTING_REPORT.md`, `KNOWN_LIMITATIONS.md` and `PRODUCTION_LAUNCH_CHECKLIST.md`.
