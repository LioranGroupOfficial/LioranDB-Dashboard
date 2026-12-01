# LioranDB Dashboard

This repository is the Next.js 16 frontend for the LioranDB dashboard. The NestJS application is the target backend and owns authentication, database access, billing, payments, provisioning, control-plane calls, notifications and scheduled work.

The requested source path `C:\Users\Omen\Downloads\projects\LioranDB-Dashboard` was not present in this workspace; the matching frontend repository is `C:\pro_projects\app-liorandb-com`.

## Frontend boundary

Browser and Server Component requests use the typed client in `src/lib/api/`:

- `NEXT_PUBLIC_API_URL` configures the public Nest origin.
- Browser requests use credentialed cookies and the CSRF double-submit token when present.
- Server requests forward the incoming session cookie and use `cache: 'no-store'` for private data.
- Authentication requests go directly to the Nest origin; the removed Next auth handlers must not be used as a fallback.

Do not put backend credentials, Razorpay secrets, SMTP credentials, control-plane tokens or database connection secrets in this repository or any `NEXT_PUBLIC_*` variable. Only public browser configuration belongs in `NEXT_PUBLIC_API_URL` and, where required by the checkout SDK, the public Razorpay key returned by the backend.

## Local setup

```bash
npm install
npm run build
```

Runtime configuration is supplied through `.env.local` or the deployment environment. Key names are intentionally not accompanied by values in documentation. The frontend commonly needs `NEXT_PUBLIC_API_URL`; backend-only keys must remain in the Nest deployment.

The browser CSRF contract requires `GET /api/auth/me` to return the matching `csrfToken` in its JSON response while keeping the `liorandb_csrf` cookie host-only on `api.liorandb.com`. The frontend keeps that token in memory and sends it as `X-CSRF-Token` with `credentials: 'include'`; it never reads the cross-subdomain cookie or stores the token in localStorage, and fails closed when the JSON token is missing. The backend must also scope the session cookie so Next server-rendered requests can receive and forward it, or server-side session hydration remains unverified.

## Staged deployment and rollback

1. Deploy Nest with the compatible session secret, cookie settings, CORS allowlist and backend environment configuration.
2. Set `NEXT_PUBLIC_API_URL` to the backend origin and verify `/api/auth/me`, customer instance reads, billing reads and low-risk mutations in staging.
3. Cut over route families through the existing `/api` paths or the configured backend origin one at a time.
4. Keep unrelated Next API handlers and scheduled-work boundaries available until payment/webhook, provisioning, Studio, support and admin parity are verified.
5. Roll back by restoring the previous frontend deployment or clearing `NEXT_PUBLIC_API_URL`; do not delete data or reset cookies as part of rollback.

## Known blockers before destructive cleanup

The current Nest target does not yet expose all read contracts needed by the UI. Admin customer detail/list, audit, policy/legal reads, support queue/detail reads, customer ticket detail/message reads, shared-hosting tenant metrics and profile hydration require explicit backend endpoints before their Next pages and models can be removed. Known stale UI paths such as `/api/admin/provision`, `/api/admin/billing/invoices/generate` and `/api/customer/billing/submit-payment` also require a product decision before cleanup.

Accordingly, no Next API route, database model, payment implementation, provisioning service, backend script or server-only dependency is deleted in this phase.

## Validation

The permitted validation command is:

```bash
npm run build
```

Tests, lint, standalone typecheck, seeds, development servers, live payments and production API calls are intentionally outside this migration step.
