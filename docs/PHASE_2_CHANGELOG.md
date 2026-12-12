# Phase 2 Changelog

## Branding

- Added centralized brand configuration in `src/config/brand.js`.
- Centralized category data in `src/config/services.js`.
- Centralized public navigation in `src/config/navigation.js`.
- Updated header and footer to use brand configuration.

## Frontend

- Redesigned the homepage into a responsive marketplace landing page.
- Added all-services, service-category, construction, about, FAQ, help, privacy, terms and refund pages.
- Added sitemap and robots configuration.
- Preserved existing search, Pandit Ji booking, authentication and protected dashboard routes.
- Added Vitest coverage for marketplace configuration and public FAQ content.
- Added ESLint tooling and lint script.

## Verification

- `npm run test:run`: 5 test files, 12 tests passed.
- `npm run lint`: passed with 60 existing/repository warnings and no errors.
- `npm run build`: passed.

