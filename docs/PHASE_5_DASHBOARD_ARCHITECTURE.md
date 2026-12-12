# Phase 5 Dashboard Architecture

## Shared shell

`src/components/dashboard/DashboardLayout.jsx` provides the responsive sidebar, role header, notification link and reusable stat/empty states.

## Role routes

- `/dashboard/customer`
- `/dashboard/worker`
- `/dashboard/contractor`
- `/dashboard/pandit`
- `/dashboard/admin`
- `/dashboard/super-admin`
- `/dashboard/support`
- `/dashboard/finance`
- `/dashboard/content`

Route guards remain frontend usability checks backed by Supabase RLS and security-definer RPC authorization.
