# Production Authentication Repair

Status: partial repair implemented; production acceptance remains blocked by unavailable live-browser access and missing disposable test accounts.

## Findings

### Customer navigation failures

The primary confirmed defect is an authentication-boundary mismatch. Protected App Router pages used `requireApiSession()` and `apiServerFetch()` during Next server rendering, but Nest owns host-only cookies on `api.liorandb.com`. Those cookies are not sent to the Next server at `app.liorandb.com`. The browser therefore had a valid session while the server-side RSC request observed no session and could redirect to `/login` or fail protected data loading.

The database list, database detail, and create flows were moved to browser-side API calls with `credentials: include` through the existing client API authority. No Next API routes were added.

### Admin redirect/reload loop

Successful admin authentication is confirmed by the supplied HAR. The same host-only-cookie/server-rendering mismatch affects `/admin`: the client can hold the authenticated admin identity while the server-rendered admin page cannot authenticate the RSC request. This is the verified mechanism capable of producing the reported loop. The exact live redirect sequence could not be reproduced because the sandbox cannot reach production and no admin test account was supplied.

### Verification inconsistency

Before this repair, login, session creation, refresh, guards, and `/api/auth/me` each reconstructed the public user projection. The current source uses the same verification expression, so the HAR mismatch is evidence of either production deployment drift/older code or inconsistent legacy document interpretation rather than a deliberate policy difference. `toSessionData()` is now the shared backend projection used by session creation and `/api/auth/me`; login returns the projection created by that same session operation.

### Invalid credentials

Nest returns `INVALID_CREDENTIALS` only for unknown users or failed password verification. The frontend submits the trimmed email and exact password value, prevents duplicate submissions with a synchronous lock, and does not retry invalid credentials. The supplied successful admin logins followed by later 401s therefore remain a separate credential-attempt issue, not evidence that the successful admin session was invalid.

## Authentication architecture

- NestJS remains the only authentication and authorization authority.
- Access token: backend-owned Secure, HttpOnly `liorandb_access` cookie; default 24 hours.
- Refresh session: backend-owned Secure, HttpOnly `liorandb_refresh` cookie; default 7 days, database-backed, rotated, revocable, and reuse-detecting.
- CSRF: backend-issued readable CSRF cookie plus matching request header for browser state changes.
- Frontend state: `initializing`, `unauthenticated`, `authenticating`, `authenticated`, `refreshing` conceptually through the existing refresh coordinator, `logging-out`, and `unavailable`. Browser storage is not an identity source.
- Refresh occurs only for the explicit `ACCESS_TOKEN_EXPIRED` response, is single-flight, and retries only safe requests once.
- Logout revokes the current backend session, clears cookie variants, cancels in-flight personalized requests, and prevents late responses from committing to the new generation.

## Modified files

Frontend (`C:\pro_projects\app-liorandb-com`):

- `src/components/customer/InstanceDetailsContent.tsx`
- `src/app/(customer)/database/page.tsx`
- `src/app/(customer)/database/[id]/page.tsx`
- `src/app/(customer)/database/create/page.tsx`
- `src/app/(customer)/database/create/CreateDatabaseClient.tsx`
- `src/app/(auth)/verify-email/page.tsx`
- `src/app/(auth)/verify-account/VerifyAccountClient.tsx`
- `src/components/database/CancelInstanceModal.tsx`

Backend (`C:\Users\Omen\Downloads\projects\lcs-backend`):

- `src/modules/auth/session.service.ts`
- `src/modules/auth/auth.service.ts`
- `src/modules/auth/auth.controller.ts`

## Verification performed

- Frontend `npm run typecheck`: passed.
- Frontend production `npm run build`: passed.
- Frontend auth/API tests: 11 passed.
- Backend production `pnpm run build`: passed.
- Backend targeted auth/security tests: 63 passed.
- Live browser probe: blocked by sandbox network policy (`ERR_NETWORK_ACCESS_DENIED`).
- Authenticated A–E production suite: not run; `AUTH_TEST_ACCOUNTS_JSON` is absent.

## Deployment and rollback

Deploy the frontend and backend images together after reviewing the diff. Preserve the existing production values for `NEXT_PUBLIC_API_URL=https://api.liorandb.com`, `AUTH_ACCESS_TOKEN_TTL_SECONDS=86400`, and `AUTH_REFRESH_TOKEN_TTL_SECONDS=604800`. Do not broaden cookie domains. Roll back by redeploying the prior known-good frontend/backend image pair; no database records are changed by this repair.

## Remaining blockers

The remaining personalized server-rendered pages still need conversion to browser-side loading before full acceptance: customer billing/account/support/usage and several admin/support pages that call `requireApiSession()` or `apiServerFetch()` directly. Production browser regression coverage also requires network access and disposable accounts A–E. These are explicitly not claimed as complete here.
