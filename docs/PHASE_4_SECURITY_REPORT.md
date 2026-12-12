# Phase 4 Security Report

## Authorization

Acceptance and rejection are server-side RPC operations. Customers cannot accept provider assignments. Providers cannot accept assignments for another provider.

Expired offers are server-authorized and must be expired by a privileged operation or scheduled worker.

Admin reassignment and admin status overrides require administrator privileges and reasons.

## Private data

Work photos use a private bucket. Upload paths begin with the authenticated customer ID and include the booking ID.

Booking status history and assignment logs use RLS for parties or operations.

## Remaining hosted verification

RLS, RPC locking, simultaneous acceptance and private bucket access require a staged Supabase environment.
