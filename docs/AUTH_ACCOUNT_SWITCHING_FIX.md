# Authentication and account-switching fix

## Scope and evidence

This change is frontend-only. The supplied production HAR verifies that NestJS login, logout, `/api/auth/me`, and the captured Account A → Account B flow succeed. It does **not** prove the separately reported symptom that later account switching fails; no production browser session with that failure or account credentials were available.

The repeated RSC requests for `/login` are not treated as proof of a redirect. Next.js may request linked routes as prefetches, and the HAR does not by itself distinguish a prefetch from a committed navigation.

## Verified root cause in the frontend

The authentication lifecycle had several generation races capable of producing stale identity or navigation decisions during account transitions:

1. `markAuthenticated()` and `markUnauthenticated()` accepted updates without requiring the response generation. A late `/api/auth/me` response could therefore publish an old user or logged-out state after a newer login had started.
2. CSRF bootstrap `finally` unconditionally cleared the module-level bootstrap promise. An obsolete bootstrap could clear a newer bootstrap reference after a transition.
3. Logout advanced the shared API generation when it began and advanced it a second time after logout succeeded. That made the lifecycle generation and API generation less coherent during the handoff.
4. The shell hydrator was an extra lifecycle write path. It was removed from the shells so the authoritative session check and login transaction are the only identity publishers.
5. Several admin/support server pages used the older local `requireRole`/`requireAnyRole` guards instead of the Nest-backed `/api/auth/me` session helper.

These are code-level findings. The HAR alone cannot establish which race, if any, caused the developer-reported later-switching symptom.

## Changes

- The lifecycle now exposes exactly these statuses: `initializing`, `unauthenticated`, `authenticating`, `authenticated`, `logging-out`, and `unavailable`.
- Only an explicit authenticated or unauthenticated `/api/auth/me` result commits identity. Network/backend failures become `unavailable`; initializing, authenticating, and logging-out never redirect to `/login`.
- Login cancels the prior generation, clears the prior in-memory identity, awaits login, reads `/api/auth/me` with `credentials: include` and `cache: no-store`, checks any user ID returned by the login response against `/me`, publishes the new identity, and only then navigates.
- Logout enters `logging-out`, aborts authenticated requests, rejects stale responses, awaits Nest logout, confirms `/api/auth/me` is unauthenticated through the existing transaction path, clears in-memory state, and navigates to `/login`.
- CSRF bootstrap cleanup is identity-safe: an old promise can only clear itself, not a newer promise.
- Admin/support route guards now use `requireApiSession`, which is backed by Nest `/api/auth/me`.
- Browser storage is not used for identity. Theme and sidebar-collapse keys remain unrelated UI preferences and are not cleared during logout.

## Responsible files

- `src/lib/auth/state.ts`: lifecycle states and generation commit rules.
- `src/lib/auth/lifecycle.ts`: login/session/logout transitions and stale-response rejection.
- `src/lib/api/client.ts`: request cancellation, shared generation, CSRF bootstrap, credentials, and no-store auth requests.
- `src/components/auth/AuthBoundary.tsx`: client route guard and authoritative session check.
- `src/app/(auth)/login/page.tsx`: login transaction and post-auth destination.
- `src/app/(auth)/verify-account/VerifyAccountClient.tsx` and `src/components/account/DeleteAccountSection.tsx`: shared lifecycle exits.
- Admin/support route pages: consistent Nest-backed server guard selection.

## Test results

- `npm run typecheck` — passed.
- Focused auth/API tests — passed: 14 tests across `auth-lifecycle.test.ts`, `api-client.test.ts`, and `auth-errors.test.ts`.
- `npx playwright test e2e/auth-account-switching.spec.ts` — 2 tests skipped because `AUTH_TEST_ACCOUNTS_JSON` was not configured. The suite is ready for disposable production accounts A–E and an `APP_URL` pointing at the standalone HTTPS frontend.
- `npm run build` — passed with Next.js 16.3.3.
- Full Jest suite — 5 suites failed / 13 passed, with 8 failures in pre-existing provisioning, gateway, deletion, and account-verification behavior unrelated to this auth change. The focused auth/API tests pass.

## Remaining limitations and required production evidence

The full production matrix was not executed because this workspace has no configured disposable accounts, production `APP_URL`, or test-account environment. To reproduce or close the remaining report, capture a Playwright trace/HAR containing at least:

- the submitted email for each login and the login response JSON;
- the `userId` from each login response, if present;
- `/api/auth/me` JSON after every login and logout;
- browser URL changes and committed document navigations, distinguished from RSC/prefetch requests;
- cookies/storage before and after each transition;
- the first stale identity or wrong-route DOM assertion after the failing switch.

Next server components still cannot be assumed to receive an API host-only cookie from `app.liorandb.com`. Nest remains the sensitive-data authority; deployment must either provide an explicitly reviewed server-to-API session boundary or move personalized server-rendered data reads behind a browser-authenticated client path. No backend cookie or CSRF security change was made here.
