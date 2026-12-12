# Payment Security Audit

## Scope

Source-level review of Razorpay client helpers, Edge Functions and payment/order binding migrations.

## Findings

- The browser loads Razorpay Checkout and supplies publishable/order information only.
- The payment-create-order function binds an order to a booking and quotation server-side.
- Payment verification compares the Razorpay signature and persisted order/amount data.
- Webhook verification and event idempotency are implemented in source.
- The client does not create verified payment records directly.
- Platform commission is implemented in migration/source logic and should not be changed without a migration and business approval.

## Risks

| Priority | Risk | Status |
|---|---|---|
| P0 | Live/test gateway behavior unverified | Blocked by no Razorpay credentials |
| P0 | Supabase Edge Functions unverified in hosted environment | Blocked by no project access |
| P0 | Refund logic and settlement behavior unverified | Requires staging test evidence |
| P1 | In-flight orders need cutover handling | Review before enabling binding migration |
| P2 | Duplicate payment request handling depends on unique/order constraints | Verify against staging records |

## Required verification

1. Create test orders from an authorized user.
2. Reject unrelated quotation/booking combinations.
3. Verify valid and invalid signatures.
4. Replay a webhook event and confirm idempotency.
5. Confirm paid/refunded state and payout calculations.
6. Confirm no gateway identifier or signature is returned in provider history.

