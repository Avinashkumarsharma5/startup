# Security Remediation

## Completed source fixes

- `.gitignore` now excludes dependencies, build output, Vite cache, coverage, logs and local environment files while preserving `.env.example`.
- Quotation authorization was verified as hardened in the latest migration.
- Existing Edge Function secret guidance keeps payment secrets outside Vite variables.
- Local test tooling was added for role and authentication helper behavior.

## Remaining remediation

| Priority | Action | Verification needed |
|---|---|---|
| P0 | Rotate credentials if Git history contains any | Git history access |
| P0 | Verify RLS for every sensitive table | Live/staging test identities |
| P0 | Verify payment signatures and webhook handling | Razorpay test credentials |
| P1 | Upgrade React Router 7 in an isolated compatibility review | React Router 6 route and redirect behavior |
| P1 | Verify Auth redirect URLs and OAuth callback settings | Supabase dashboard |
| P1 | Review stale migration state on the hosted database | Supabase project access |
| P1 | Initialize Git and protect main/production branches | Repository administration |
| P2 | Add scheduled retention cleanup invocation | Operations setup |
| P2 | Implement verified phone ownership flow | SMS provider and OTP UX |

## Explicitly not changed

- No database reset or destructive SQL was executed.
- No production records or migrations were deployed.
- No payment or Supabase credentials were added or exposed.
- No super-admin account was created or promoted.
- Pandit Ji routes and booking behavior were preserved.

