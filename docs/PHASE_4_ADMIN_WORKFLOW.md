# Phase 4 Admin Workflow

Admin booking management continues through the existing `/admin/bookings` route.

Reassignment now:

- Requires the administrator role
- Requires an explicit reason
- Validates the selected provider
- Preserves the previous attempt in assignment history
- Creates an assignment log

The existing service and provider candidate views remain available.
