# Phase 4 Booking Lifecycle

Existing `public.booking_state` remains the database status enum. Phase 4 uses it for server-authorized transitions and adds `assignment_status` text for offer lifecycle clarity.

## Transition rules

- Customer may cancel eligible pending, confirmed, assigned or accepted bookings.
- Provider may accept assigned work, then progress through on-the-way, arrived, in-progress and completed.
- Admin overrides require a reason.
- Every status change is recorded in `booking_status_history`.
- Closed bookings stop live-location sharing.

## Status history

History records old status, new status, actor, reason and relevant assignment metadata.
