# Phase 3 Location System

## Reused model

The existing `locations` table remains the hierarchy source:

State -> District -> Block -> Panchayat -> Village

## Added model

`user_addresses` supports structured address fields and optional GPS coordinates. Provider locations continue to use existing location and service-area tables.

## Client integration

- Jharkhand districts use the existing location service.
- Cascading location modules are available for parent-child loading.
- GPS remains browser-permitted and coordinate-only.

No coordinates or location records are fabricated.
