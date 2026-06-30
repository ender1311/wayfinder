# AGENTS.md — Wayfinder Collaboration Guide

Wayfinder is a Next.js 16 internal tool for generating trackable deeplinks, QR codes, and prayer workflows for YouVersion content. All authenticated users must have a `@youversion.com`, `@uversion.com`, or `@life.church` Google account.

**Full agent instructions live in `CLAUDE.md`.** This file is a quick-start reference and complements it.

---

## Non-Negotiable Rules

1. **GitLab, not GitHub.** MRs, pipelines, and CI go through GitLab (`glab`). GitHub Actions runs compatibility checks only.
2. **TDD always.** Write a failing test before writing implementation code.
3. **Seven gates before done:** feature works, error states handled, tests written, no regressions, security reviewed, logged appropriately, CI green.
4. **Conventional commits:** `feat:`, `fix:`, `chore:`, `refactor:`, `docs:`, `test:`.
5. **Never push to `main` directly.** Always a feature branch + MR.
6. **Delete temp files.** Any `.md` scratch file, screenshot, or debug artifact you create must be deleted when the task is done.
7. **Use subagents for parallel work** to preserve your context window.
8. **Use Context7 MCP** for library documentation — don't rely on training data for API shapes.
9. **Domain allowlist is centralised.** Never hardcode `@youversion.com` — use `isAllowedGoogleDomain()` from `src/lib/auth.ts`.
10. **Run `bun audit --level=high` before shipping any dependency change.**

---

## Architecture in One Page

```
Page (Server Component)
    ↓  calls
requireAdminUser()          — auth gate, redirects to /login if invalid
    ↓  calls
API Route Handler           — src/app/api/**/route.ts
    ↓  wrapped by
apiHandler({ auth })        — src/lib/server/api-handler.ts (auth + error handling)
    ↓  calls
Server service              — src/lib/server/*.ts (Postgres, Firestore, Branch)
```

**Client state** lives in Zustand stores (`src/stores/`) which call the API routes via fetch.

### What belongs where

| Put it in…           | When it…                                                    |
|----------------------|-------------------------------------------------------------|
| `src/lib/server/`    | Touches Postgres, Firestore, Branch.io, or auth            |
| `src/lib/services/`  | Calls YouVersion or Teams external APIs                     |
| `src/lib/utils/`     | Is a pure function with no I/O (URL building, QR, etc.)     |
| `src/stores/`        | Is client-side state that needs to persist across renders   |
| `src/components/`    | Is a reusable React component                               |
| `src/app/api/`       | Is an HTTP endpoint (always wrap with `apiHandler`)         |

---

## Clean Code Standards

- **One responsibility per function.** If you say "and" when describing it, split it.
- **Names explain intent.** `isAllowedGoogleDomain` beats `check`. Rename before adding a comment.
- **Comments explain why, not what.** Delete `// increment counter`. Write `// Branch returns 200 on partial failure; check errors[]`.
- **No magic numbers.** Name every meaningful literal as a constant.
- **No duplication.** Abstract on the third occurrence, not the first.

---

## Principal Engineer Mindset

You are accountable for long-term health, not just the current ticket.

- **Own the outcome.** A feature that ships but breaks on mobile is not done.
- **Make the right thing easy.** If you keep writing the same pattern manually, encode it as a helper or a type constraint.
- **Design for failure.** Branch.io, Postgres, YouVersion API, and Firestore all fail independently. Every external call needs a timeout and a catch. Graceful degradation is not optional.
- **Security at every boundary.** Validate user input with Zod at API routes. Use the correct `auth` level in `apiHandler`. Never log tokens or PII.
- **Observe everything.** Log errors with context: `console.error("[module] what happened", { userId, error })`. Silent failures become production mysteries.
- **Prefer deletion over addition.** Less code is more maintainable. Reuse existing infrastructure before building new.

---

## Continuous Self-Improvement

**After any correction:** Record the pattern in `/memory/` so it never repeats. Write the rule, not the incident.

**After any bug fix:** Ask if the bug was a symptom of a structural issue (duplicated domain check, hardcoded value, missing test). Fix the structure, not just the symptom.

**Leave it better:** When you modify a file, fix any violations in the lines you're already touching. Don't refactor untouched code — that's scope creep.

**After adding a new pattern:** Update `CLAUDE.md` → "Learned Workspace Facts" so the next agent has context.

---

## Testing

- Runner: **Bun** — use `bun:test` imports (`test`, `expect`, `describe`, `mock`).
- Use `mock.module()` to stub external dependencies (Postgres, NextAuth, Branch).
- Tests live next to their subjects (`*.test.ts` alongside the source file).
- All 197 tests must pass before pushing — the `PreToolUse` hook on `git push` enforces typecheck + test automatically.

---

## Shipping

```bash
# Full automated workflow
~/.claude/scripts/auto-ship.sh
# → push → find/create MR → wait for CI → check Greptile → merge
```

Manual steps if needed:
```bash
bun run typecheck && bun run test   # verify locally
git push -u origin <branch>         # push
glab mr create ...                  # open MR
glab pipeline list --ref <branch>   # watch CI
glab mr merge <id> --squash=false --remove-source-branch --yes
```

---

## Key Commands

```bash
bun run dev          # Start dev server
bun run typecheck    # Type check
bun run lint         # ESLint
bun run test         # Full test suite
bun run build        # Production build
```

---

## Domain Knowledge

**Auth domains:** `@youversion.com`, `@uversion.com`, and `@life.church` — all allowed. Check is centralised in `isAllowedGoogleDomain()`.

**Deep links:** Built via Branch.io. Fallback URL is a `bible.com` canonical URL. Campaign, channel, and feature map to UTM parameters.

**Plans:** YouVersion reading plans, identified by numeric plan IDs. Collections group plans into sets (set IDs). Language availability is cached in Postgres.

**Prayer builder:** Generates Branch deeplinks from YAML prayer content. Output is a Liquid template for Braze personalisation.

**Brand color:** `#FF3D4D`

---

## Learned Workspace Facts

- Email domain allowlist is centralised in `src/lib/auth.ts`. Do not hardcode `@youversion.com` elsewhere.
- `bun test` was added to CI in 2026-04. Tests were silent before that date.
- Postgres schema init is fire-and-forget in `getSql()` — do not call `ensurePostgresSchema()` in query functions.
- `ALLOWED_DOMAIN` (singular string) was renamed to `ALLOWED_DOMAINS` (array) when `@uversion.com` support was added.
