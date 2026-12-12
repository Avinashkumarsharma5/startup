# Phase 3 Security Report

## RLS

New tables use RLS and role-aware policies. Public service/category and provider service records are restricted to active or approved records.

## Verification

Provider verification state transitions are controlled through administrator RPC/role checks. The existing `review_vendor_application` function remains the provider profile synchronization mechanism.

## Contractor isolation

Contractor teams are readable by owners, operations roles and active team members. Invitation acceptance is a server-side RPC. Owner/member private records remain isolated by RLS.

## Private data

Identity documents and portfolio access continue to use private storage buckets and signed URLs. Bank details are not added to public provider views.

## Known limitations

- Live RLS testing was not possible without hosted identities.
- Migration execution was not performed against a hosted database.
- Team invitation lookup is not yet a public user-directory feature.
- Database integration tests require a disposable staging project.
