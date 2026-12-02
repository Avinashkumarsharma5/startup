# Production Launch Checklist

## Before launch

- [ ] Back up hosted Supabase database
- [ ] Verify migration history
- [ ] Push migrations with `npx supabase db push`
- [ ] Deploy payment Edge Functions
- [ ] Set Razorpay test secrets
- [ ] Add Razorpay webhook endpoint
- [ ] Test one approved-worker booking end to end
- [ ] Test quotation approval and payment verification
- [ ] Test quotation rejection
- [ ] Test live location sharing and end-state cleanup
- [ ] Test customer, worker, contractor and admin RLS
- [ ] Create the first super-admin through the approved bootstrap SQL
- [ ] Verify document upload and signed URL access
- [ ] Verify notification delivery
- [ ] Replace placeholder marketplace name

## Before live money

- [ ] Switch to Razorpay live credentials
- [ ] Complete Razorpay account and settlement setup
- [ ] Configure commission and payout operating policy
- [ ] Complete legal terms and privacy policy
- [ ] Configure support phone/email
- [ ] Set Vercel production environment variables
- [ ] Run Vercel production build
- [ ] Test a real low-value transaction
