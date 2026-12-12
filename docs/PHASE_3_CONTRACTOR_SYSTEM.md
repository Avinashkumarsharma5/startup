# Phase 3 Contractor System

## Implemented

- Contractor team creation
- Team type and capacity
- Consent-based team member invitations
- Member skills and leader/member role
- Invitation acceptance/decline RPC
- Owner/member RLS boundaries

## Route

`/contractor/dashboard` is protected for approved VENDOR accounts.

## Security

Arbitrary users cannot be activated as team members by a contractor:

- The owner creates an invitation.
- The recipient must call the invitation RPC.
- Direct updates to membership status are restricted to the contractor owner.

## Remaining integration

Team member invitation lookup by email or public user search should be added in a later UI pass. Raw user UUID entry is operational-only and not a final customer workflow.
