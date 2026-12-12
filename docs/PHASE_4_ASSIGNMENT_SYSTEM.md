# Phase 4 Assignment System

## Assignment RPCs

- `accept_booking_assignment`
- `reject_booking_assignment`
- `reassign_booking`
- `expire_booking_assignment_offers`
- `run_booking_matching`

## Race safety

Bookings are row-locked before acceptance/rejection. Assignment acceptance verifies:

- Authenticated actor owns the assignment
- Booking is still assigned
- Active offer exists
- Offer has not expired

A partial unique index permits only one `ASSIGNED` attempt per booking.

## Reassignment

Admin reassignment requires a reason and records an assignment log and previous provider.
