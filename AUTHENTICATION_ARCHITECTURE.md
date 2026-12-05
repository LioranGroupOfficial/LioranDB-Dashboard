# Authentication authority and runtime boundaries

## Current architecture

NestJS at `NEXT_PUBLIC_API_URL` is the only authentication authority. The
browser calls the API directly with `credentials: 'include'`; the browser
stores the backend-owned HttpOnly `liorandb_access` and `liorandb_refresh`
cookies and JavaScript never reads or writes them. `GET /api/auth/me` supplies
the authoritative user and CSRF token.

## Frontend changes

- Login bootstraps CSRF, submits the current form values, then confirms the
  session with `GET /api/auth/me` before changing frontend identity.
- Post-login navigation uses the verified Nest role and verification state.
- Authenticated request generations cancel old requests and reject late
  responses during logout/account switching.
- Logout awaits NestJS logout before clearing in-memory identity and navigating.
- Personalized browser requests use the shared API request wrapper, which
  resolves the API origin, sends `credentials: include`, adds the in-memory
  `X-CSRF-Token`, and uses `no-store` for auth-sensitive requests.
- The unused `iron-session` dependency was removed. No local session fallback,
  cookie signing, token storage, or `/src/app/api` route was added.

## Server Component compatibility

An API host-only cookie on `api.liorandb.com` is not sent to
`app.liorandb.com`, so protected personalized data loaders must fetch in the
browser. The dashboard summary now follows that model: the shell renders
first, then the browser API client loads protected data with a skeleton.

To retain these SSR paths, deployment needs one reviewed compatible boundary:

1. configure the backend session and CSRF cookies with `Domain=.liorandb.com`
   while retaining `HttpOnly`, `Secure`, `SameSite=Lax`, and `Path=/`; or
2. migrate the affected personalized pages to client-side API fetching with
   loading/error states.

Option 1 broadens cookie scope and requires backend/security review. No such
backend change was made here.

## Validation

- `npm run typecheck` passed.
- Focused lifecycle and API-client tests passed: 10 tests.
- `npm run build` passed.
- Runtime verification still required with disposable accounts: cookie
  acceptance, CSRF bootstrap, A-to-B switching, logout, expired session,
  backend outage, protected rendering, and cross-subdomain behavior.
