# Frontend-only Next.js migration

## Outcome

Next.js now owns presentation, navigation, client state, and browser requests only. The browser API client resolves `NEXT_PUBLIC_API_URL`, always sends credentials, obtains CSRF state from NestJS, applies `cache: no-store` to personalized requests, coordinates refreshes, cancels stale requests during account changes, and retries an expired safe request at most once.

The root `AuthBoundary` is the single persistent client authentication boundary. It reads `/api/auth/me`, distinguishes initialization, authenticated, unauthenticated, unavailable, and transition states, and only navigates after a definitive session result. It does not validate cookies or authorize API operations; NestJS remains authoritative.

## Removed or migrated

- Removed `src/lib/api/server.ts` and `src/lib/api/session.ts`.
- Removed server-authenticated route loaders from the application route tree.
- Removed all Next.js API routes; `src/app/api` does not exist.
- Converted private route pages to browser loaders and client components.
- Converted account, billing, legal, support, admin, hosting, customer, and database route loading away from Next.js database/API access.
- Retained server components only for public presentation, metadata, static routing shells, and route parameters.
- Replaced the old frontend environment example with frontend-safe values only.

The old database/business-logic modules under `src/lib` are no longer imported by application routes. They are legacy source retained temporarily for historical tests and should be removed in a separate cleanup once those tests are moved to NestJS ownership.

## Backend endpoint changes

Added guarded NestJS browser endpoints:

- `GET /api/admin/customers` and `GET /api/admin/customers/:id` (`admin` role).
- `GET /api/customer/legal` for active policies and the current user’s acceptance state.
- `GET /api/admin/support` and `GET /api/admin/support/:id` (`admin` or `support` role).

Existing NestJS guards, CSRF interceptor, CORS allow-list, tenant filtering, rate limiting, audit logging, and cookie-based access/refresh sessions remain in place. Backend defaults are 24 hours for access tokens and 7 days for refresh sessions.

## Remaining server-side code

Next.js still has public metadata/image/robots/manifest generation and static route/layout shells. No private application request is performed by those shells. NestJS owns database access, billing, payments, provisioning, support, hosting, authentication, sessions, cookies, and authorization.

## Verification performed

- Frontend `npm run typecheck`: passed.
- Frontend `npm run build`: passed.
- Frontend account-verification regression test: passed (10 tests).
- Full frontend Jest suite: 13 suites passed, 5 legacy infrastructure/URI suites failed; these failures are outside the Next.js routing/auth migration and remain documented for follow-up.
- Backend `pnpm run build`: passed.
- Backend workspace `pnpm exec tsc --noEmit`: existing test-only type errors remain in `test/integration/memory-model.spec.ts` and `test/resilience/retry-and-recovery.spec.ts`; the Nest build itself passes.
- Static audit: no `src/app/api` directory and no application imports of `api/server`, `api/session`, or server route guards.

Production login, hard-refresh, renewal, outage, and 20-cycle account-switch tests still require deployed HTTPS frontend/API credentials and real test accounts. They were not claimed here because this workspace does not provide those production fixtures. Run the existing Playwright suite against `https://app.liorandb.com` with `NEXT_PUBLIC_API_URL=https://api.liorandb.com` before release.

## Deployment

1. Set only `NEXT_PUBLIC_APP_URL` and `NEXT_PUBLIC_API_URL=https://api.liorandb.com` in the Next.js deployment.
2. Remove frontend copies of `AUTH_SECRET`, database URLs, SMTP credentials, Razorpay secrets, control-plane keys, seed credentials, and other backend-only variables.
3. Configure those secrets only in the NestJS deployment.
4. Verify NestJS CORS allows `https://app.liorandb.com`, cookies are `Secure`/`HttpOnly` as appropriate, and the CSRF cookie/header contract is enabled.
5. Build and deploy both repositories independently. Do not add a Next.js proxy or API route.

## Limitations and follow-up

Some legacy admin presentation screens currently use a generic client resource view while their older bespoke server-rendered table components are retired. The API and authorization paths are in NestJS, but those screens should receive a follow-up visual pass before release. The production regression matrix remains a deployment validation task, not a compile-time claim.
