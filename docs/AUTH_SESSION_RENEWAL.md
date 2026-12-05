# Authentication and automatic session renewal

## Verified root cause

The production dashboard error was not evidence of an expired session. The
dashboard server component called `CustomerDashboardSummaryWidgets`, which
called `getCustomerDashboardSummary → apiServerFetch` from the Next.js server.
That request had no browser cookie context. The backend-owned host-only cookie
belongs to `api.liorandb.com`, so it is not available to a request originating
from the Next server at `app.liorandb.com`. The backend returned an
authentication failure and the frontend classified it as “Your session has
expired.” The browser-side billing request succeeded because it did send
`credentials: include`.

Affected files: `src/app/(customer)/dashboard/page.tsx`,
`src/components/dashboard/widgets/CustomerDashboardWidgets.tsx`,
`src/lib/api/data.ts`, `src/lib/api/server.ts`, and `src/lib/api/client.ts`.
The dashboard summary is now fetched client-side after the shell renders.

## Authentication architecture

NestJS remains the exclusive authentication and authorization authority. It
issues signed HS256 access JWTs and random opaque refresh tokens. The frontend
does not implement API routes, read tokens, or store authentication state in
Web Storage. Browser requests use `credentials: include`, CSRF protection, and
`cache: no-store` for private responses.

Access tokens last 24 hours by default (`AUTH_ACCESS_TOKEN_TTL_SECONDS=86400`).
Refresh sessions last 7 days by default
(`AUTH_REFRESH_TOKEN_TTL_SECONDS=604800`) and have an absolute expiry; rotation
does not extend that expiry.

Cookies are host-only on `api.liorandb.com`: `liorandb_access` has `HttpOnly`,
`Secure` in production, `SameSite=Lax`, `Path=/`, and access max-age;
`liorandb_refresh` has the same security flags, `Path=/api/auth`, and the
absolute session expiry. Legacy `liorandb_session` variants are cleared during
login/logout. No shared cookie domain is required.

## Persistence and rotation

`auth_sessions` stores session ID, user ID, token family, SHA-256 refresh-token
hash, timestamps, absolute expiry, last use, revocation metadata, and a short
previous-token marker. Only hashes are persisted. The custom LioranDB adapter
provides filter-guarded atomic `updateOne`, so rotation succeeds for exactly one
request matching the old hash. A stale/reused token revokes its family; a
parallel request receives `REFRESH_IN_PROGRESS` and cannot mint another token.
Expired sessions are cleaned in bounded batches of 100. No transaction or TTL
index is assumed.

## Frontend renewal

`src/lib/api/client.ts` is the central browser API client. It renews only on
the explicit `ACCESS_TOKEN_EXPIRED` code, uses one in-process single-flight
refresh, and retries only idempotent requests once. Login, signup, logout and
refresh are excluded from replay. Network failures remain recoverable and do
not become logout. Authentication generations cancel obsolete requests during
account switching and logout.

## Legacy migration and deployment

Legacy iron-session cookies are not trusted as an identity authority. Deploy
the backend first with the new `AUTH_*_TTL_SECONDS` settings and existing
`AUTH_SECRET`, then deploy the frontend. Existing legacy cookies are explicitly
invalidated on the next auth transition and users must sign in again. Rollback
must restore the prior backend/frontend pair together; the new cookies are not
read by the legacy backend.

## Validation

`pnpm run build` passes in the backend repository and `npm run build` passes in
the frontend repository. Focused existing frontend auth tests cover API
credentials, CSRF setup, error classification, cancellation, generation
isolation, logout, outage handling, and account switching. Production-equivalent
browser tests still required before deployment: shortened-TTL renewal, refresh
reuse, multi-tab concurrency, logout during refresh, five-account switching,
backend outage recovery, duplicate submissions, and non-idempotent replay
safety. No production records were modified and no image was pushed.

## Remaining limitations

Other personalized pages still contain legacy server-side data loaders and must
be migrated to the same browser-fetch pattern before claiming complete
production parity. They must not be “fixed” by broadening cookie scope without
a separate security review.
