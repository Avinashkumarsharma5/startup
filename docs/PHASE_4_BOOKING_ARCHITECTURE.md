# Phase 4 Booking Architecture

## Core reuse

Phase 4 extends the existing `bookings`, `booking_assignment_attempts`, `booking_quotations`, notifications and live-location infrastructure. It does not create a duplicate booking system.

## Added migration

`20261212000300_phase4_booking_engine.sql`

## Added structures

- Booking numbers and assignment lifecycle columns
- `booking_status_history`
- `booking_assignment_logs`
- `booking_reschedule_requests`
- `booking_cancellation_requests`
- `booking_assignment_settings`
- Private `booking-work-photos` storage bucket
- Quotation revision and cost-breakdown columns

## Module structure

- `src/modules/bookings/bookingService.js`
- `src/modules/bookings/bookingAssignmentService.js`
- `src/modules/bookings/quotationService.js`
- `src/modules/bookings/cancellationService.js`
- `src/modules/bookings/bookingValidation.js`
