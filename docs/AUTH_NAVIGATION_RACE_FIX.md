# Authentication navigation race fix

## Verified root cause

The unexpected `/dashboard` → `/login` navigation was requested by the Next.js
server-rendered dashboard page, not by a failed NestJS session check in the
browser. `src/app/(customer)/dashboard/page.tsx` called `requireApiSession()`.
That helper runs `GET /api/auth/me` from the Next.js server, where an API
host-only cookie for `api.liorandb.com` is not available from
`app.liorandb.com`. The server therefore saw an unauthenticated request and
issued `redirect('/login')` while the browser session was valid.

The HAR sequence is consistent with this: login succeeded, browser `/api/auth/me`
succeeded, `/dashboard` loaded, then an RSC request for `/login` appeared with
`Next-URL: /dashboard`. The backend did not return an authentication failure.

The backend verification mismatch had a separate, verified cause. `loginUser()`
projected a User without `accountVerification` and `accountRegistrationPaid`,
then computed `accountVerified` from those missing fields. `/api/auth/me`
selected the fields and returned the correct value. The projection was fixed;
cookie security and session protections were unchanged.

## Original execution sequence

1. Login form accepted a submit and called the Nest login endpoint.
2. The browser confirmed `/api/auth/me` and published the authenticated user.
3. Login used `window.location.replace('/dashboard')`.
4. Next rendered the dashboard and its server guard called the API without the
   browser's API host-only cookie.
5. The server guard redirected the otherwise authenticated browser to `/login`.
6. Independently, the client `AuthBoundary` could also issue a redirect if its
   lifecycle effects observed an unauthenticated state during initialization.

## Corrected execution sequence

1. Login and signup call `preventDefault()` and acquire a synchronous ref lock.
2. Exactly one mutation request is sent.
3. The response is followed by one generation-scoped, `no-store` authoritative
   `/api/auth/me` read with `credentials: include`.
4. The returned identity is checked against the mutation response and published
   atomically for the current generation.
5. The form handler makes the single post-auth `router.replace()` decision.
6. The dashboard no longer performs a server-side redirect based on a cookie it
   cannot see. `AuthBoundary` remains the browser navigation owner and only
   redirects after an explicit authoritative unauthenticated response.

## Race and cache protections

- `initializing`, `authenticating`, `signing-up`, `logging-out`, and backend
  failures do not redirect to `/login`.
- Authoritative session reads are deduplicated within one auth generation and
  are never reused after an account transition.
- Existing request cancellation and generation checks reject stale responses,
  including stale `finally` state updates.
- Auth requests remain `cache: 'no-store'`; browser API requests retain
  `credentials: 'include'`.
- Auth navigation diagnostics are emitted in development or when
  `NEXT_PUBLIC_AUTH_NAV_DIAGNOSTICS=1`. They include component, route,
  destination, state, generation, sanitized user ID, reason, correlation ID,
  and timestamp; secrets are never logged.

## Modified files

Frontend:

- `src/app/(auth)/login/page.tsx`
- `src/app/(auth)/signup/page.tsx`
- `src/app/(customer)/dashboard/page.tsx`
- `src/components/auth/AuthBoundary.tsx`
- `src/lib/auth/lifecycle.ts`
- `src/lib/auth/state.ts`

Backend:

- `src/modules/auth/auth.service.ts` in `C:\Users\Omen\Downloads\projects\lcs-backend`

## Verification

- Frontend `npm run typecheck`: passed.
- Focused frontend auth/API tests: 15 passed.
- Frontend `npm run build`: passed with Next.js 16.3.3.
- Backend auth-session isolation regression: 2 passed.
- Frontend Playwright production switching suite: 2 skipped because no
  `AUTH_TEST_ACCOUNTS_JSON` with five disposable accounts was configured.
- Backend production build: passed after allowing generated-file replacement in
  the secondary repository.

The five-account production HTTPS matrix, signup/verification flow, slow or
cancelled requests, out-of-order responses, and 20-switch loop still require a
running standalone Next build, running production Nest build, separate HTTPS
hostnames, and disposable test accounts. No deployment or production data was
changed.

## Remaining limitation

Other personalized server-rendered customer/admin/support pages still contain
server-side guards and API reads. They must either receive a deliberately
reviewed shared-cookie/server-to-API boundary or be migrated to browser-authenticated
client data reads. The dashboard redirect implicated by the supplied HAR is
removed; NestJS remains the authorization boundary for private API data.
