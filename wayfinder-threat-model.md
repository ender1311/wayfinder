# Wayfinder Threat Model

## Executive Summary
Wayfinder is an internet-reachable Next.js 16 application deployed on Vercel. It mixes public partner/tooling APIs with internal staff workflows backed by Auth.js sessions, Firestore, Branch, YouVersion APIs, GitHub, and Microsoft Teams.

The highest-risk themes remain:
- Domain-only admin authorization for routes that expose or mutate Teams webhook secrets.
- Backend egress to arbitrary webhook URLs.
- Public heavy-read endpoints whose current in-memory rate limiting is unlikely to hold under distributed traffic.

## Scope And Assumptions
- In scope:
  - Runtime server and auth surfaces under `src/app/api/**`
  - Server-side integrations under `src/lib/server/**` and `src/lib/services/**`
  - Authenticated user and admin flows in `src/stores/versions.ts`, `src/stores/collections.ts`, and `src/stores/master-collections.ts`
  - Firestore access policy in `firestore.rules`
  - Deployment and function sizing config in `vercel.json` and `.gitlab-ci.yml`
- Out of scope:
  - Purely presentational UI components without security-relevant data flow
  - `node_modules`, generated build output, and lockfiles except as supply-chain context
  - Third-party service internals for Google Auth, Firestore, Branch, YouVersion, GitHub, and Microsoft Teams
- Explicit assumptions:
  - The production app is publicly reachable on the internet before application-level auth.
  - The unauthenticated `/api/plans/*` endpoints are intentionally public for partner/tooling use.
  - Teams webhook URLs are high-impact secrets because possession allows posting into privileged channels.
  - The app is primarily single-tenant for internal YouVersion staff rather than customer multi-tenancy.
  - CI/CD and Vercel secrets are managed outside the repo and injected at deploy/runtime.

## System Model
### Primary components
- Public Next.js application on Vercel serves browser pages plus API routes for public plan tooling, Branch link creation, admin notification management, and authenticated user data. Evidence: `src/app/api/**`, `vercel.json`.
- Auth.js with Google sign-in is the primary identity system; sign-in is restricted to `@youversion.com` accounts and route handlers authorize against the current session. Evidence: `src/providers/AuthProvider.tsx`, `src/lib/auth.ts`, `src/lib/server/admin-auth.ts`.
- Firestore stores per-user versions and collections, a shared `app_data/master_collections` document, server-only YouVersion cache data, server-side `plan_collections`, and Teams webhook records. Evidence: `firestore.rules`, `src/lib/server/firebase-admin.ts`, `src/lib/server/youversion-cache.ts`, `src/app/api/admin/notifications/route.ts`.
- External integrations include YouVersion Reading Plans APIs, Branch link creation, GitHub commit retrieval, and Teams webhook posting. Evidence: `src/lib/services/youversion-api.ts`, `src/app/api/branch/route.ts`, `src/app/api/admin/notifications/send/route.ts`, `src/lib/services/teams.ts`.
- CI/build exists but is separate from runtime: GitHub Actions handles lint/build, and GitLab CI deploys to Vercel. Evidence: `.github/workflows/ci.yml`, `.gitlab-ci.yml`.

### Key trust boundaries
- Internet user -> public Next.js API routes (`/api/plans/*`, `/api/version`)
- Authenticated internal user -> admin Next.js routes (`/api/admin/*`, `/api/branch`, `/api/master-collections`)
- Next.js server -> Firestore via Admin SDK
- Next.js server -> external SaaS APIs (YouVersion, Branch, GitHub, Teams)

## Assets
| Asset | Why it matters | Security objective |
| --- | --- | --- |
| Teams webhook URLs in `teams_webhooks` | Possession allows posting into privileged internal channels and spoofing trusted notifications. | C, I |
| Auth.js session cookies for internal users | Sessions gate admin routes, Branch creation, and plan-collection mutation. | C, I |
| Branch key and admin API key from runtime secrets | Abuse would enable branded link creation or access to admin-only plan routes. | C, I |
| Shared Firestore data (`app_data/master_collections`, `plan_collections`) | Drives shared operational behavior and internal curation outputs. | I, A |
| Availability of public `/api/plans/*` endpoints and upstream YouVersion cache | These endpoints are intentionally public and partner-facing, so outages or throttling directly affect external use. | A |
| Firestore admin runtime identity | Grants server-side access to Firestore beyond client rules. | C, I |

## Entry Points And Attack Surfaces
| Surface | How reached | Trust boundary | Notes | Evidence |
| --- | --- | --- | --- | --- |
| Public plan processing | `POST /api/plans/process` | Internet -> Next.js -> YouVersion API / Firestore cache | Expensive endpoint with large `plan_limit` bounds and optional cache refresh. | `src/app/api/plans/process/route.ts` |
| Public collection lookup and refresh | `GET /api/plans/collections/:setId?refresh=true` | Internet -> Next.js -> Firestore cache / YouVersion API | Refresh invalidates shared cache before repopulating. | `src/app/api/plans/collections/[setId]/route.ts` |
| Public plan mapping lookup | `GET /api/plans/[planId]/collections`, `GET /api/plans/[planId]/sets/[setId]` | Internet -> Next.js -> Firestore | Unauthenticated server-side reads of `plan_collections`. | `src/app/api/plans/[planId]/collections/route.ts`, `src/app/api/plans/[planId]/sets/[setId]/route.ts` |
| Branch link creation | `POST /api/branch` | Internal user -> Next.js -> Branch API | Accepts arbitrary fallback URL. | `src/app/api/branch/route.ts` |
| Admin notification CRUD | `GET/POST/DELETE /api/admin/notifications` | Internal user -> Next.js -> Firestore | Domain-only admin gate; `GET` returns raw webhook URLs. | `src/app/api/admin/notifications/route.ts`, `src/lib/server/admin-auth.ts` |
| Admin notification send/test | `POST /api/admin/notifications/send`, `POST /api/admin/notifications/test` | Internal user -> Next.js -> Teams or arbitrary URL | Sends backend POST requests to stored webhook URLs. | `src/app/api/admin/notifications/send/route.ts`, `src/app/api/admin/notifications/test/route.ts`, `src/lib/services/teams.ts` |
| Shared master collections writes | Authenticated browser via admin route | Internal user -> Next.js -> Firestore | Server-mediated writes to global shared document. | `src/stores/master-collections.ts`, `src/app/api/master-collections/route.ts` |
| CI deploy pipeline | GitLab CI deploy job | CI runner -> Vercel | Uses Vercel token and project metadata for deployment. | `.gitlab-ci.yml` |

## Top Abuse Paths
1. An attacker with any valid internal session calls `GET /api/admin/notifications`, extracts raw Teams webhook URLs, then posts spoofed messages directly to privileged channels.
2. A malicious internal user registers an attacker-controlled or internal-network URL as a webhook, then triggers `test` or `send` so the backend posts from its server network position.
3. A remote attacker floods `POST /api/plans/process` and refresh-enabled collection endpoints across many source IPs, forcing repeated upstream fetches and cache churn.
4. An internal user with admin-route access writes arbitrary entries into `app_data/master_collections`, polluting shared collection data.
5. A compromised internal user submits an arbitrary external `fallbackUrl` to `POST /api/branch`, generating official short links that redirect to attacker-controlled destinations.

## Threat Model Table
| Threat ID | Threat | Existing controls | Main gaps | Priority |
| --- | --- | --- | --- | --- |
| TM-001 | Domain-only admin access exposes high-impact Teams webhook secrets. | Session auth plus `@youversion.com` email check in `verifyAdminAuth`; sign-in restricted in `src/lib/auth.ts`. | No finer-grained RBAC; `GET` returns raw webhook URLs; no evidence of audit logging. | high |
| TM-002 | Stored webhook URLs can be abused for backend egress or SSRF-style probing. | Route requires internal auth; URL parser checks syntax; outbound requests use HTTPS `fetch`. | No allowlist to Teams domains; no private-address blocking; no proof-of-ownership challenge. | high |
| TM-003 | Public heavy plan endpoints can be abused to degrade availability and increase cost. | Request-shape validation; in-memory rate limiting; Firestore caching. | Rate limiting is per-instance memory state; refresh is public; heavy endpoints allow large bounds. | high |
| TM-004 | Shared master collections can be modified by any internal user who passes the current admin check. | Server-mediated route auth; duplicate avoidance in normal flow. | Admin policy is still domain-only; no review workflow or append-only audit metadata. | medium |
| TM-005 | Official Branch links can redirect to attacker-controlled destinations. | Internal session required; Branch key stored server-side. | No allowlist or review policy for `fallbackUrl`; no creator or destination monitoring. | high |

## Focus Paths For Security Review
| Path | Why it matters | Related threats |
| --- | --- | --- |
| `src/app/api/admin/notifications/route.ts` | Central secret-management and admin mutation surface; currently returns raw webhook URLs and accepts arbitrary destinations. | TM-001, TM-002 |
| `src/app/api/admin/notifications/send/route.ts` | Triggers bulk outbound posts and mixes admin auth with external network egress. | TM-001, TM-002 |
| `src/app/api/admin/notifications/test/route.ts` | Single-shot backend POST primitive against stored webhook URLs. | TM-002 |
| `src/lib/services/teams.ts` | Defines backend POST behavior to stored webhook URLs; key SSRF and egress review point. | TM-002 |
| `src/lib/server/admin-auth.ts` | Entire admin trust decision is currently an email-suffix check after session auth. | TM-001, TM-004 |
| `src/app/api/plans/process/route.ts` | Highest-cost public endpoint with broad bounds and cache-refresh interaction. | TM-003 |
| `src/app/api/plans/collections/[setId]/route.ts` | Public refresh path invalidates and repopulates shared cache. | TM-003 |
| `src/proxy.ts` | Global API throttling is enforced here, but current design depends on in-memory per-instance state. | TM-003 |
| `src/lib/server/rate-limiter.ts` | Confirms memory-backed rate limiting and high authenticated quotas. | TM-003 |
| `src/app/api/master-collections/route.ts` | Shared Firestore write path for collection curation. | TM-004 |
| `src/app/api/branch/route.ts` | Official Branch link generation path accepts arbitrary fallback destinations. | TM-005 |
