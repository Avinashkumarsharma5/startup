# Phase 3 Worker System

## Reused workflow

Worker registration continues through `vendor_applications`, approved via `review_vendor_application`, and published into `vendor_profiles`.

## Provider services

Approved providers can maintain service offerings in `provider_services`, including:

- Primary service
- Experience
- Minimum booking amount
- Active status

## Verification states

The migration adds application workflow state:

`SUBMITTED -> UNDER_REVIEW -> DOCUMENTS_REQUIRED -> APPROVED/REJECTED/SUSPENDED`

The existing enum-based vendor status remains compatible.

## Availability

Existing provider working-hours and unavailable-date tables remain the availability source.

## Remaining integration

The direct application form is implemented. Document upload and final bank/payout details still require a staged, access-controlled workflow.
