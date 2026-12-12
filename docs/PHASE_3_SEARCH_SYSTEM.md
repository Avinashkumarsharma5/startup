# Phase 3 Search System

## Database search

`search_available_workers` remains the provider search RPC. It has been extended to match:

- Legacy vendor type
- Dynamic service/category records
- Approved active providers
- District and provider service areas
- Optional valid GPS distance

## Filtering

Search parameters continue to support service, district, block, panchayat, village, provider location and distance.

## Pagination

Public provider search is currently bounded to 100 records. Frontend service pagination is implemented through `fetchActiveServices`.

## Private data

The public RPC returns profile fields only and does not expose documents or bank data.
