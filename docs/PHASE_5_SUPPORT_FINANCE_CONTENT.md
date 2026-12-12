# Phase 5 Support, Finance and Content Dashboards

## Support

`/dashboard/support` uses the existing support ticket queue. The migration adds support-agent authorization without granting finance or role-management access.

## Finance

`/dashboard/finance` uses `finance_dashboard_summary`, which permits only FINANCE, ADMIN or SUPER_ADMIN identities and reports real payment/payout record counts.

No transaction values or earnings are fabricated.

## Content

`/dashboard/content` uses the real `content_pages` table and is restricted to content managers, admins and super admins.
