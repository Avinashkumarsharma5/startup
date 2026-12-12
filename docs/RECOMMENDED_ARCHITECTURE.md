# Recommended Architecture

## Keep

- React component and page boundaries
- Supabase service modules under `src/lib`
- Server-side RPC and RLS authorization
- React Router route structure
- Supabase Realtime as an update signal, not a security boundary
- Existing Pandit Ji and booking workflows

## Improve incrementally

1. Separate public, protected and operations route groups.
2. Extract common loading/error boundaries.
3. Centralize API errors and retries.
4. Split the large analytics/admin bundle into route-based chunks.
5. Move remaining duplicated role checks into reusable guards while retaining backend enforcement.
6. Add integration tests against a disposable Supabase staging project.
7. Add typed API models or schema validation before processing RPC responses.

## Do not do in Phase 1

- Full UI rewrite
- Replacement of Supabase data services
- Removal of existing Pandit Ji functionality
- Direct writes from the frontend to sensitive financial tables
- Trusting frontend role values for authorization
