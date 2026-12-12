# Phase 4 Quotation System

Existing booking quotations are retained.

The migration adds revision number, labour, material, inspection, additional, tax, terms and revision-request fields.

`revise_booking_quotation`:

- Requires the assigned provider
- Requires a pending quotation
- Expires the old quotation
- Creates a higher revision number
- Calculates the server-side revised total
