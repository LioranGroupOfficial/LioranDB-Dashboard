# Frontend UI audit

Date: 2026-12-05

## Scope and result

The complete `src` tree was audited for application data dumps, including route pages, dynamic routes, loaders, dialogs, sheets, and detail components. The normal application JSON fallback was removed. API payloads are now mapped to domain-specific layouts, tables, badges, metrics, and detail fields. Code samples, connection examples, policy prose, request serialization, tests, and diagnostic logging were retained where they are not UI response dumps.

## Route inventory

### Admin

| Route | UI | Status |
| --- | --- | --- |
| `/admin` | `AdminOverviewClient` | Existing domain dashboard |
| `/admin/audit` | `AdminAuditClient` | Existing audit table |
| `/admin/billing` | `AdminBillingClient` | Existing invoice/usage UI |
| `/admin/coupons` | `CouponManagerClient` | Existing coupon management |
| `/admin/customers` | `AdminCustomersClient` | Existing customer table |
| `/admin/customers/[id]` | Explicit customer identity and database ownership view | Repaired |
| `/admin/databases` | `AdminDatabasesClient` | Existing database table |
| `/admin/databases/[id]` | `AdminDatabaseDetailClient` | Repaired; overview, infrastructure, connections, users, credentials, operations, audit |
| `/admin/hosting` | `AdminHostingClient` | Existing node/capacity/health UI |
| `/admin/instances` | Link to managed database fleet | Existing redirect-style page |
| `/admin/policies` | `AdminPoliciesClient` | Existing policy UI |
| `/admin/provisioning` | Link to managed database fleet | Existing redirect-style page |
| `/admin/shared-hosting` | `AdminSharedHostingClient` | Existing tenant allocation UI |
| `/admin/shared-hosting/[tenantId]` | Explicit tenant allocation and quota view | Repaired |
| `/admin/support` | Explicit support queue table | Repaired |
| `/admin/support/[id]` | Explicit ticket detail and conversation view | Repaired |

### Customer

| Route | UI | Status |
| --- | --- | --- |
| `/dashboard` | Dashboard widgets and actions | Existing domain dashboard |
| `/database` | Database table and create action | Existing domain list |
| `/database/[id]` | Instance details, credentials, migration, users, shared storage, danger zone | Existing domain detail |
| `/database/create` | Database creation form | Existing form |
| `/billing` | Billing client and invoice list | Existing domain billing UI |
| `/account` | Account settings, password, notifications, deletion | Existing account UI |
| `/usage` | Explicit usage metrics and usage table | Repaired |
| `/support` | Explicit support queue table | Repaired |
| `/support/[id]` | Explicit ticket detail and conversation view | Repaired |
| `/onboarding/legal` | Legal document and acceptance form | Existing domain UI |

### Support and authentication

`/support-console`, `/support-console/tickets/[id]`, `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/verify-email`, and `/verify-account` were inspected. Support console routes now use the same explicit queue/detail views. Authentication and legal pages contain forms, policy prose, or code-like content only; no raw API response viewer was found.

## Reusable presentation

The audit reuses `AdminDataPresentation` primitives (`AdminPageHeader`, `LoadingSkeleton`, `ErrorState`, `EmptyState`, `MetricCard`, `StatusBadge`, `ResourceUsageBar`, and `CopyableId`). `ClientRouteLoader` now requires an explicit view and maps scalar, list, nested, status, timestamp, identifier, and quota fields deliberately. Sensitive credential fields are not rendered from arbitrary response objects.

## Database detail repair

`/admin/databases/[id]` now loads the existing `AdminDatabaseDetailClient` instead of the generic JSON fallback. It preserves supported user, credential rotation, suspension/resume, restart, backup, reset, terminate, and audit actions. The interface presents database/customer metadata, allocation mode, region, hosting node identity, live health, endpoint and gRPC information, storage allocation, billing estimate, users, credentials, operations, and audit history. Live infrastructure fields are independently nullable; an unreachable node is represented as `UNKNOWN`/`Unavailable` while stored metadata remains usable.

## Loading, empty, and error handling

The shared loader now renders an actual loading skeleton and retryable inline error state. Domain views provide empty states for empty queues, customer database lists, ticket replies, and usage records. Missing optional fields are shown as `Unavailable`; they are not replaced with fabricated identifiers or capacity values.

## Remaining limitations

- The API contract does not consistently return node metadata, HTTPS endpoints, gRPC endpoints, or historical usage rows for every deployment. Those fields intentionally remain unavailable when absent.
- Existing management actions and API paths were preserved; no new endpoint or server-side fetching was introduced.
- Visual browser verification against a live backend was not possible in this environment. Dark/light theme behavior is implemented with the existing CSS variables and was checked by preserving the shared class patterns.

## Verification

- Recursive raw-render audit: passed for normal application UI. Remaining `<pre>`/`<code>` usage is limited to connection and developer code examples or legal prose; remaining `JSON.stringify` usage is request serialization, tests, filtering/logging, or non-UI utilities.
- `npm run typecheck`: passed.
- `npm run build`: passed; Next.js compiled, typechecked, collected page data, generated static pages, and finalized route optimization.
- Backend files modified: none.
- Deployment: not performed.
