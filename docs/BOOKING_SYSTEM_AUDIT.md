# Booking System Audit

## Scope

Audited booking creation and retrieval helpers, customer/provider pages, assignment RPCs and quotation migration sources.

## Preserved workflows

- Pandit Ji routes `/panditbooking` and `/pandit-booking` remain present.
- Customer booking creation stores the user ID server-side.
- Provider and customer bookings are retrieved through separate RLS-protected queries.
- Provider assignment and reassignment use RPC operations.
- Accepted providers can update eligible booking statuses.
- Quotations support PENDING, APPROVED, REJECTED and EXPIRED states.
- Customer acceptance/rejection uses protected RPC functions.

## Findings

| Priority | Finding | Recommendation |
|---|---|---|
| P0 | Booking authorization must remain backend-enforced | Keep protected RPCs and test RLS with real identities |
| P1 | `updatePendingBookingDetails` error handling depends on RPC responses | Validate RPC deployment and preserve existing UI error handling |
| P1 | Realtime subscriptions are not a source of truth | Existing refresh-and-RLS pattern should remain |
| P2 | JSON notes are used for UI detail fields | Preserve compatibility; add typed columns only in a later migration |
| P2 | Fixed and inspection workflows are distinct | Do not merge pricing behavior in this phase |

## Quotation authorization

The latest function:

- Requires authentication.
- Validates amount, items and notes.
- Locks and verifies the booking exists.
- Uses a null-safe distinct comparison.
- Rejects null provider assignments.
- Requires approved active provider status for provider submissions.
- Restricts submissions to assigned providers or admins.
- Allows quotation only for INSPECTION bookings.
- Rejects closed bookings.

