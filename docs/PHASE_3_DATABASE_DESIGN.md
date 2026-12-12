# Phase 3 Database Design

## Migration

`20261212000200_phase3_marketplace_foundation.sql`

## Existing reused entities

- `profiles`
- `vendor_profiles`
- `vendor_applications`
- `services`
- `bookings`
- `locations`
- `provider_working_hours`
- `provider_unavailability`
- `provider_service_locations`

## Added entities

- `service_categories`
- `service_attributes`
- `service_pricing_rules`
- `provider_services`
- `provider_service_areas`
- `user_addresses`
- `provider_verification_history`
- `contractor_teams`
- `contractor_team_members`

## Relationships

- Categories own services.
- Providers offer services through `provider_services`.
- Providers cover districts/locations through `provider_service_areas`.
- Customers own addresses.
- Contractors own teams.
- Team members belong to teams through invitation records.
- Verification history references applications and reviewers.

## Security

RLS is enabled for new tables. Public reads are limited to active categories, approved active providers and public provider offerings. Customer addresses and provider team data are owner/member restricted.

## Verification limitation

The migration was not executed against a live/staging Supabase database. It must be tested before production deployment.
