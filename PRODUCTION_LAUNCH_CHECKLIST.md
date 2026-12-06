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
- [ ] Test service, district, block, panchayat and village search filters against staging fixtures
- [ ] Test GPS distance results at the service-radius boundary, without permission, and with missing provider coordinates
- [ ] Test initial automatic assignment, admin override/reassignment, provider acceptance, provider decline and next-provider reassignment
- [ ] Verify new booking notifications reach operations and assignment notifications reach the selected provider
- [ ] Test quotation approval and payment verification
- [ ] Test quotation submission by an unassigned user (including a NULL provider booking) is rejected and leaves booking totals unchanged
- [ ] Test suspended/unapproved providers cannot submit quotations, transition bookings or publish live location
- [ ] Test duplicate vendor applications cannot be created or reactivated concurrently
- [ ] Test webhook signature rejection, duplicate event delivery, wrong order/amount/currency and retry behavior
- [ ] Test quotation rejection
- [ ] Test live location sharing and end-state cleanup
- [ ] Test customer, worker, contractor, staff and admin RLS
- [ ] Test vendor earnings and safe payment history against verified payment fixtures
- [ ] Test payout request only accepts completed, paid ledger entries; verify concurrent/duplicate request protection and admin settlement transitions
- [ ] Test service pricing, seven-day working hours, leave exclusions in matching, and document-expiry ownership/alerts
- [ ] Reconcile admin GMV, net revenue, refunds, commission and payouts against payment/payout ledger fixtures
- [ ] Test daily/weekly/monthly sales, conversion/cancellation rates and district/provider analytics date boundaries
- [ ] Verify provider coordinates are not exposed by public table access/RPC output
- [ ] Test support-ticket ownership, operations queue and rate limits
- [ ] Test completed-booking review authorization and matching suggestions/manual override
- [ ] Test PWA installation and offline shell in supported browsers
- [ ] Create the first super-admin through the approved bootstrap SQL
- [ ] Verify document upload and signed URL access
- [ ] Verify administrator document access is recorded before signed URL issuance
- [ ] Configure and test a daily service-role invocation of `purge_ended_booking_locations()` and verify 30-day retention
- [ ] Verify notification delivery
- [ ] Verify support phone/email/WhatsApp contacts and service terms/privacy disclosures
- [ ] Import and validate authoritative Jharkhand locality data before enabling lower-level location claims
- [ ] Configure and test provider no-response timeout policy/scheduler, or explicitly operate without automatic timeout rematching

## Before live money

- [ ] Switch to Razorpay live credentials
- [ ] Complete Razorpay account and settlement setup
- [ ] Configure commission and payout operating policy
- [ ] Complete provider KYC and payout beneficiary verification; test settlement reconciliation
- [ ] Confirm the payout processor, settlement reference procedure and refund/partial-refund accounting before enabling live vendor payouts
- [ ] Complete legal terms and privacy policy
- [ ] Implement administrator MFA, security audit trail and required retention/deletion controls
- [ ] Configure support phone/email
- [ ] Set Vercel production environment variables
- [ ] Run Vercel production build
- [ ] Test a real low-value transaction
