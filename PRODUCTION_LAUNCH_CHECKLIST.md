# Production Launch Checklist

## Before launch

- [ ] Back up hosted Supabase database
- [ ] Verify migration history
- [ ] Apply migrations to staging in timestamp order; verify RLS and RPC behavior before production
- [ ] Review in-flight payment/order cutover before applying payment order binding
- [ ] Apply production migrations with `npx supabase db push` only after staging sign-off
- [ ] Deploy payment Edge Functions
- [ ] Set Razorpay test secrets
- [ ] Add Razorpay webhook endpoint
- [ ] Test one assigned-provider booking and approved quotation end to end
- [ ] Test quotation approval and payment verification
- [ ] Test webhook signature rejection, duplicate event delivery, wrong order/amount/currency and retry behavior
- [ ] Test quotation rejection
- [ ] Test live location sharing and end-state cleanup
- [ ] Test customer, worker, contractor, staff and admin RLS
- [ ] Test support-ticket ownership, operations queue and rate limits
- [ ] Test completed-booking review authorization and matching suggestions/manual override
- [ ] Test PWA installation and offline shell in supported browsers
- [ ] Create the first super-admin through the approved bootstrap SQL
- [ ] Verify document upload and signed URL access
- [ ] Verify notification delivery
- [ ] Verify support phone/email/WhatsApp contacts and service terms/privacy disclosures
- [ ] Import and validate authoritative Jharkhand locality data before enabling lower-level location claims

## Before live money

- [ ] Switch to Razorpay live credentials
- [ ] Complete Razorpay account and settlement setup
- [ ] Configure commission and payout operating policy
- [ ] Complete provider KYC and payout beneficiary verification; test settlement reconciliation
- [ ] Complete legal terms and privacy policy
- [ ] Implement administrator MFA, security audit trail and required retention/deletion controls
- [ ] Configure support phone/email
- [ ] Set Vercel production environment variables
- [ ] Run Vercel production build
- [ ] Test a real low-value transaction
