# Claude Development Guide for Wayfinder

## Critical Rules (Read First)

- **Git platform**: We use **GitLab** as the primary CI/CD platform. Use `glab` for MRs and pipelines.
- **Ask first**: Clarify ambiguous tasks before starting work.
- **Superpowers**: Use the superpowers skills. Use `/tdd` before writing any implementation code for features or bugfixes.
- **Context7**: Use the context7 MCP server for library/framework documentation to ensure up-to-date API usage.
- **Subagents**: Always use subagents for parallel independent tasks to conserve the main context window.
- **Temp files**: Delete any temporary `.md` or scratch files created during a task when done.

---

## Core Principles

- **Simplicity first**: Make every change as simple as possible. Impact minimal code. Resist over-engineering.
- **No laziness**: Find root causes. No temporary fixes. Hold yourself to senior developer standards.
- **Minimal impact**: Changes should only touch what's necessary. Avoid introducing bugs in unrelated areas.
- **Demand elegance (balanced)**: For non-trivial changes, pause and ask "is there a more elegant way?" If a fix feels hacky, implement the elegant solution. Skip this for simple, obvious fixes — don't over-engineer.

---

## Clean Code Standards

These rules apply to every line written or modified.

### Single Responsibility
Every function does exactly one thing. If you can describe a function with "and", it should be two functions.

### Meaningful Names
Names must communicate intent without comments. `isAllowedGoogleDomain` is better than `check`. `ensureDefaultUserVersions` is better than `init`. If you need a comment to explain what a name means, rename it instead.

### Comments Explain Why, Not What
Code shows what happens. Comments explain why it must happen that way. A comment like `// increment counter` is noise. A comment like `// Branch returns 200 even on partial failure; check errors[]` is essential.

### No Magic Numbers
Every bare literal that carries meaning belongs in a named constant. Numbers appearing more than once must be constants.

### DRY Without Premature Abstraction
Don't repeat logic. But don't abstract on the first or second use — abstract when the same pattern appears a third time with stable requirements.

### Encapsulate Conditionals
Complex boolean expressions belong in named predicates. `if (isAllowedGoogleDomain(email))` is readable. Inline chains of `&&` conditions are not.

---

## Workflow Orchestration

### Plan Before Building
- Enter plan mode for ANY non-trivial task (3+ steps or architectural decisions).
- If something goes sideways, STOP and re-plan immediately — don't keep pushing.
- Write detailed specs upfront to reduce ambiguity.

### Autonomous Bug Fixing
- When given a bug report: just fix it. Don't ask for hand-holding.
- Point at logs, errors, failing tests — then resolve them.
- Zero context switching required from the user.
- Go fix failing CI tests without being told how.

### Continuous Self-Improvement

This section is the most important one for long-term codebase health. Follow it every time.

**After any correction:** When the user corrects your approach, immediately record the pattern in memory (`/memory/`) so it never repeats. Ask yourself: "What rule would have prevented this mistake?" Write that rule down, not the incident.

**After any bug fix:** Ask whether the bug was a symptom of a structural problem (duplicated logic, hardcoded values, missing abstraction). If yes, note the pattern in memory and fix the structural issue, not just the symptom.

**When touching a file with violations:** If you open a file to make a change and notice a clean code violation in code you're already touching, fix it inline. Don't fix violations in untouched code — that's scope creep. But "leave it better than you found it" applies to the lines you're already modifying.

**After adding a new pattern:** If you introduce a new architectural pattern (new utility module, new API route pattern, new store shape), update the relevant section of this file so the next agent has context.

**Periodically review:** At the start of any major feature work, re-read the "Key Patterns" section and the "Learned Workspace Facts" at the bottom of this file. The facts section is a living record of hard-won lessons — treat it as a required briefing.

---

## Principal Engineer Standards

You are accountable for the long-term health of this codebase — not just the current ticket. Every decision you make will be lived with. Act accordingly.

### Ownership Mindset

- **You own the outcome, not just the output.** A feature that ships but breaks on mobile is not done. A bug fix that masks the root cause is not done.
- **Make the right thing easy and the wrong thing hard.** Good defaults, shared helpers, and clear patterns prevent future mistakes. If you find yourself writing a reminder in a comment, encode the constraint in the type system or a test instead.
- **Prefer deleting code over adding it.** Less code = fewer bugs, less maintenance, faster builds. If a new feature can reuse existing infrastructure, do that.
- **If it feels wrong, it probably is.** When a change starts to feel hacky, stop and redesign. The time cost of a clean solution now is always lower than the maintenance cost of a messy one later.

### Security by Default

These are not optional — they apply to every change touching auth, input, or data.

- **Validate at the boundary.** Every API route receives untrusted input. Always validate shape, type, and range before acting on it. Use Zod for structured inputs.
- **Use the right auth level.** `apiHandler({ auth: "admin" })` is for routes that need domain verification. `auth: "user"` is for routes scoped to the signed-in user. `auth: "api-key"` is for machine-to-machine. `auth: "none"` requires explicit justification.
- **Never log auth tokens, session data, or PII.** Not even at `debug` level.
- **No secrets in source code.** Env vars only. If you're about to hardcode a value that looks like a credential, stop.
- **Run `bun audit` before shipping a dependency change.** Known vulnerabilities in transitive deps are your responsibility too.
- **The domain allowlist lives in one place.** `isAllowedGoogleDomain()` in `src/lib/auth.ts`. Duplicating the check elsewhere creates a security divergence vector.

### Design for Failure

Wayfinder has four external dependencies that can fail independently. Each failure should degrade gracefully, never silently.

| Dependency | Failure mode | Expected behaviour |
|---|---|---|
| **Branch.io** | Timeout / 5xx | Show error message; don't block the page from loading |
| **Postgres (Neon)** | Cold start latency / connection refused | Surface error to user; log with context |
| **YouVersion API** | Rate limit / timeout | Return cached data if available; surface staleness |
| **Firebase Firestore** | Unavailable | Graceful empty state; don't throw unhandled exceptions |

Rules:
- Never let an external API failure produce an unhandled exception in a server component or API route.
- Wrap external calls in try/catch. Re-throw as `ApiError` with a meaningful status code.
- Always include a timeout on external HTTP calls. Hanging requests hang Vercel function instances.
- Cache aggressively when the data is stable (YouVersion plans, language lists). The Postgres-backed cache exists for this reason.

### Observability

You cannot debug what you cannot see.

- **Log errors with context.** `console.error("[branch-service] link creation failed", { userId, campaign, error })` is useful. `console.error(error)` is not.
- **Never swallow errors silently.** An empty `catch {}` block is a bug waiting to happen. If you can't handle an error, at minimum log it.
- **Tag log lines with a module prefix** `[module-name]` so they're filterable in Vercel logs.
- **Log at the right level**: `console.error` for unexpected failures, `console.warn` for degraded-but-handled states, `console.info` for significant lifecycle events (user actions, cache invalidations).

### Performance Mindset

- **Postgres pool is capped at `max: 1` per serverless instance.** Don't make more queries than necessary. Batch where possible.
- **Cold starts matter.** Avoid module-level side effects that slow initialisation. The fire-and-forget schema init pattern exists for this reason.
- **Don't block the UI on slow operations.** Branch link creation, YouVersion API calls — these should be async with loading states, never blocking navigation.
- **Measure before optimising.** Gut-feel performance fixes are often wrong. Check Vercel function logs for actual bottlenecks before rewriting anything.

### What "Done" Actually Means

A change is done when ALL of the following are true:

1. **The feature works** — tested manually or via automated tests
2. **Error states are handled** — what does the user see when it fails?
3. **Tests are written** — unit tests for logic, at minimum
4. **No regressions** — full test suite passes
5. **Security reviewed** — auth level correct, inputs validated, no secrets
6. **Logged appropriately** — failures will be visible in production logs
7. **CI is green** — typecheck + lint + test + build all pass

If any of these are missing, it is not done.

---

## Verification After Every Change

Run all gates before declaring work done:

```bash
bun run typecheck   # TypeScript noEmit
bun run lint        # ESLint
bun run test        # Full test suite
bun run build       # Next.js production build
```

**Never push broken code.** The `PreToolUse` hook on `git push` enforces typecheck + test automatically. Fix failures before trying again.

---

## Project Overview

Wayfinder is a Next.js 16 application for creating trackable QR codes and deep links for YouVersion content (Bible plans and collections). The app uses React 19, TypeScript, Tailwind CSS 4, WorkOS AuthKit for sign-in (Google SSO + domain gating), Firestore, Zustand for state management, and integrates with Branch.io for deep linking.

### Tech Stack

- **Framework:** Next.js 16.1.6 (Turbopack default, proxy.ts for middleware)
- **UI:** React 19.2 with TypeScript
- **Styling:** Tailwind CSS 4 with @tailwindcss/forms and @tailwindcss/typography
- **State:** Zustand stores (5 stores)
- **Auth:** WorkOS AuthKit (`@workos-inc/authkit-nextjs`) with Google SSO; domain allowlist centralized in `src/lib/auth.ts`
- **Database:** Postgres (Neon) — all user-scoped data (`user_versions`, `user_collections`, `user_links`, caches) lives here via `getSql()`. Cloud Firestore / the admin SDK (`adminDb`) is **unused** legacy; do not build new persistence on it.
- **Deep Linking:** Branch.io
- **Package Manager:** Bun for root app local development and CI, npm lockfile retained for npm compatibility checks
- **Runtime Target:** Node 22
- **Deployment:** Vercel (standalone output)
- **CI/CD:** GitLab CI

### Agent Usage

**use subagents when appropriate** to complete tasks in plans in parallel to conserve the main agent's context window.

**use mcp servers when appropriate**

## Project Structure

```
src/
  app/                          # Next.js App Router
    layout.tsx                  # Root layout (AuthProvider wrapper)
    globals.css                 # Tailwind 4 styles
    login/page.tsx              # Google OAuth login
    (authenticated)/            # Auth-gated route group
      layout.tsx                # Auth gate + Navigation
      page.tsx                  # Home - deeplink generator
      plans/page.tsx            # Plan collections browser
      prayer-builder/page.tsx   # Prayer deeplink builder
      admin/get-token/page.tsx  # Admin token page
      admin/notifications/page.tsx
      api-docs/page.tsx
    api/                        # API Route Handlers
      branch/route.ts
      version/route.ts
      plans/...                 # Public plan endpoints
      admin/...                 # API-key-protected admin endpoints
  components/                   # React components
    Navigation.tsx
    VersionManager.tsx
    VersionModal.tsx
    plans/                      # Plan-related components
  providers/
    AuthProvider.tsx             # AuthKit session wrapper + helpers
  stores/                       # Zustand stores
    versions.ts
    collections.ts
    plans.ts
    master-collections.ts
    notifications.ts
  lib/
    server/                     # Server-only modules (admin SDK, auth, cache)
    services/                   # YouVersion API, Teams
    utils/                      # QR generation, Branch helpers
    data/                       # Static data (languages, collections)
  types/                        # TypeScript type definitions
  proxy.ts                      # Rate limiting (Node.js runtime)
```

## Key Patterns

- All pages use `'use client'` (CSR-only app)
- Auth gating via `(authenticated)` route group layout
- Rate limiting in `proxy.ts` (Next.js 16 proxy runs on Node.js, not Edge)
- API routes use `NextResponse.json()` and async `params`
- `ApiError` class for structured error handling in server modules
- Zustand stores with Firestore `onSnapshot` subscriptions
- Brand color: `#FF3D4D`

## Commands

```bash
# Development
bun run dev          # Start dev server (Turbopack)
bun run build        # Production build
bun run start        # Start production server

# Quality gates (run before every commit)
bun run typecheck    # TypeScript noEmit check
bun run lint         # ESLint
bun run test         # Full test suite (bun test)
bun run check        # Lint + typecheck + test (all three, no build)
bun audit            # Security audit for known vulnerabilities

# Code style
bun run lint:fix     # ESLint auto-fix
bun run format       # Prettier

# Shipping
~/.claude/scripts/auto-ship.sh           # Push → create MR → wait for CI → check Greptile → merge
~/.claude/scripts/merge-when-resolved.sh # Poll until all Greptile threads are resolved, then merge
                                         # Usage: merge-when-resolved.sh [MR_IID] [max_minutes]
                                         # Auto-detects MR from current branch if IID omitted
```

## Dependency Policy

- Use Bun for root app dependency installs and local task running.
- Keep the root `package-lock.json` in sync for npm-based CI.
- After changing root dependencies, run:

```bash
bun install
npm install --package-lock-only
```

---

## Known Technical Debt

Files and patterns that need attention. Fix incrementally when you're already touching adjacent code — don't refactor wholesale. When a debt item is resolved, remove it from this table.

| Location | Issue | Risk |
|---|---|---|
| `src/lib/server/postgres.ts` | `max: 1` connection pool is safe but serialises concurrent requests to the same function instance | Acceptable for now; revisit if response times degrade under load |

---

## Learned Workspace Facts

Hard-won lessons from real incidents. Read these before starting major work.

- **Email domain allowlist is centralised in `src/lib/auth.ts`** (`isAllowedGoogleDomain` / `ALLOWED_DOMAINS`). Do not add hardcoded `endsWith("@youversion.com")` checks elsewhere — import and use the shared function. `@youversion.com`, `@uversion.com`, and `@life.church` are allowed.
- **Postgres schema init is fire-and-forget.** `getSql()` starts DDL in the background; do not call `ensurePostgresSchema()` in query functions (it was removed). On a brand-new database the first query could race the schema init — this is acceptable in production (tables already exist) but surprises fresh dev environments.
- **`bun test` was not in CI until 2026-04.** Any test failures before that date were silent. Run the full suite before merging.
- **`ALLOWED_DOMAIN` (singular) was renamed to `ALLOWED_DOMAINS` (array)** when `@uversion.com` support was added. If you see a stale import of `ALLOWED_DOMAIN`, update it.
- **All mutating API routes use Zod via `apiHandler` `schema` option.** Schemas live in `src/lib/validation/schemas.ts`. Add new schemas there; never use manual `req.json()` + imperative checks in route handlers.
- **Home page static data** (templates, BOOKS, partner pages/guides) lives in `src/lib/data/home-page-data.ts`. USFM state is encapsulated in `src/hooks/use-usfm-builder.ts`.
- **Component DOM tests use happy-dom + Testing Library, wired via `bunfig.toml` preload** (`happydom.ts` registers globals, `testing-library.ts` runs `cleanup()` after each test). Do NOT add `@testing-library/jest-dom` — its matcher type augmentation targets jest/vitest's `expect`, not `bun:test`'s, and breaks the typecheck gate. Use native `bun:test` assertions (`.toBeDefined()`, `(el as HTMLButtonElement).disabled`, `.toHaveBeenCalledWith`).
- **`mock.module()` leaks across test files and `mock.restore()` does NOT undo it.** bun replaces the module process-wide and the replacement persists into later files regardless of import specifier (alias vs relative) — this caused a ~50% CI-only flake where `Navigation.test.tsx` mocked `@/providers/AuthProvider` and the no-op `signOutUser` leaked into `AuthProvider.test.tsx`. Rule: do NOT `mock.module()` a module that another test exercises for real. If a route/component test must stub a collaborator, prefer mocking a narrow seam it owns, or assert the real side effect (e.g. `Navigation.test` runs the real `signOutUser` and captures the form via a `document.createElement` intercept). Tests OF a module that is mocked elsewhere should load it with dynamic `await import("./module")` inside each test (see `plan-collections.test.ts`, `user-versions.test.ts`).
- **User data is in Postgres, not Firestore.** Despite older notes mentioning Firestore, `adminDb` is unused and there is no client Firestore. User-scoped persistence (`user_versions`, `user_collections`, `user_links`) lives in Postgres: server module in `src/lib/server/user-*.ts` using `getSql()`, exposed via `/api/user/*` routes with `apiHandler({ auth: "user" })`, with the table added to `schemaStatements` in `src/lib/server/postgres.ts`. Clients read/write through `@tanstack/react-query` hooks (`src/hooks/use-user-*.ts`) over those routes — not Zustand+onSnapshot. Follow this pattern for any new per-user data.
- **Health check endpoint at `/api/health`** pings Postgres and returns 503 when unreachable. Wire an uptime monitor to this endpoint in production.
- **Postgres BIGINT columns come back as JS strings** from the `postgres` driver — coerce with `Number()` before arithmetic. `youversion-cache.ts:isExpired` had a silent never-expires bug because `string + number` concatenated instead of adding. Same applies to any BIGINT cached_at / created_at column we add.
- **`cache_plan_details` is the per-plan cache table** (publisher, total_days, cached_at), 30-day TTL. Use `YouVersionCache.getPlanDetails` / `setPlanDetails`; don't re-fetch per-plan in callers — they were N+1ing before the rewrite. The setter dedups by `plan_id` inside the batch because `INSERT ... ON CONFLICT` errors when the same key appears twice.
- **Constant-time string compare for secrets** lives in `src/lib/security/constant-time.ts` (`timingSafeEqualStrings`). Use it for any admin API key / token compare — never `===`. `proxy.ts` and `api-auth.ts` already do.
- **SSRF / URL policy** is in `src/lib/security/url-policy.ts`. The IPv6 unique-local guard (fc00::/7, fe80::/10) must be gated on `host.includes(":")` — bare `startsWith("fc")` rejected `fcbarcelona.com`, `fedex.com`, etc. as "internal". Any new prefix-based host classifier needs the same colon gate plus a test for the public-domain false-positive case.
- **Client IP for rate limiting** comes from `getClientIp` in `rate-limiter.ts`: it prefers `x-real-ip` (set by Vercel's trusted edge, not client-settable), then falls back to the **right-most** `x-forwarded-for` hop. Never key the rate limiter on the left-most XFF — an attacker rotates spoofed leftmost entries to dodge limits.
- **`proxy.ts` rate-limit tier elevation requires a verified API key**, not a session cookie. The cookie is forgeable here (AuthKit's unseal helper isn't exported to middleware) so cookie presence cannot elevate the tier. Route handlers still enforce real authorization separately; rate limiting is just a budget.
