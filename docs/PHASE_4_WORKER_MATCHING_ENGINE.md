# Phase 4 Worker Matching Engine

The existing `_matching_booking_workers` and `match_booking_workers` functions remain the eligibility source.

Eligibility requires:

- Approved provider profile
- Available provider
- Active customer-facing role
- Mandatory service/skill match or preferred-worker match
- Location coverage
- Existing untried-provider constraints for reassignment

## Scoring formula

The documented source-level formula for logged candidate runs is:

- Preferred worker: 25
- District match: 20
- Block match: 15
- Panchayat match: 10
- Village match: 10
- Distance proximity: up to 10

The formula is a ranking aid, not a fake provider guarantee. Actual provider verification and availability remain mandatory.
