# i18n Foundation — Design Spec

**Date:** 2026-06-24
**Status:** Approved (design) — ready for implementation planning
**Sub-project:** #1 of the App Localization & Tutorial Video program (see "Program context")

---

## Program context

This spec is the first of a multi-part program. The full program:

1. **i18n foundation** (this spec) — locale backbone, persistence, RTL scaffolding, extensible registry, and a language switcher on the tutorials page.
2. **App string localization** — extract all hardcoded UI strings into catalogs, machine-translate to 7 languages, full per-page Arabic RTL pass.
3. **Tutorial video playback** — HLS player (`hls.js` + native-HLS fallback) that reads the global locale to pick audio + caption tracks.
4. **Content pipeline** — Playwright screen-recordings of the real app (no burned-in text) + VoxCPM2 voiceover (EN/ES/FR/PT/DE/AR; Afrikaans caption-only) + caption authoring/translation + HLS packaging.
5. **Integration & rollout** — wire all tutorials, remove legacy title-card MP4s, tests, ship.

Each sub-project gets its own spec → plan → implementation cycle. Sub-project #3 depends on #1 (the global locale).

### De-risking spikes (completed before this spec)

- **hls.js playback (PASS):** a hand-built HLS asset with 2 audio renditions (EN/AR) + 2 subtitle tracks switched audio and captions live in headless Chromium, Arabic rendered RTL, zero page errors. Confirms the HLS delivery model for sub-project #3.
- **VoxCPM2 voiceover (PASS):** generated EN + AR voiceover at 48 kHz on this M4 Pro (MPS, ~1.8× realtime). Audio quality approved by the user. Afrikaans is unsupported by VoxCPM2 → caption-only. Voice consistency across clips will use a pinned reference sample (decided in sub-project #4).

---

## Goal

Stand up application-wide internationalization so a single **global locale** drives the entire app's UI language and text direction, persisted per account, with an architecture that scales to more languages by adding data (a catalog) rather than code.

This sub-project delivers the **backbone + a working switcher + shell/nav strings** as proof. Translating every screen is sub-project #2.

## Supported locales (initial)

`en`, `es`, `fr`, `pt-BR`, `de`, `af`, `ar` — English is the default and fallback. Arabic is RTL; all others LTR. The set is defined once in a registry (below) and is expected to grow.

## Non-goals (this sub-project)

- Extracting/translating all app strings (→ #2).
- Full per-page RTL layout audit (→ #2; this sub-project handles the app shell + `dir` plumbing only).
- Any video/caption/audio work (→ #3, #4).
- Moving the switcher into global nav (explicitly kept on the tutorials page for now; the registry/provider make relocating it trivial later).

---

## Architecture

### Decision: next-intl **without** i18n routing

The app uses route groups (`(authenticated)`) and has no URL locale segment. Adding `[locale]` segments would force restructuring the entire `app/` tree and `proxy.ts`. Because the locale is tied to a **per-account preference** rather than the URL, we use next-intl's *no-routing* mode: locale is resolved from a cookie/account preference, and URLs are unchanged.

### Locale resolution (SSR-correct)

Resolved in the root server layout, in priority order:

1. `NEXT_LOCALE` cookie (if present and a supported locale)
2. `Accept-Language` request header, mapped to the nearest supported locale
3. `en` (default)

The resolved locale and its direction set `<html lang={locale} dir={dir}>`, so Arabic paints RTL from first render. The app is wrapped in `NextIntlClientProvider` with that locale's messages.

> `Accept-Language` (server-readable) is used for first-visit detection rather than `navigator.language` (client-only) so SSR renders the correct locale without a flash.

### Persistence: cookie (fast SSR) + Postgres (durable per-account)

> **Correction vs. original draft:** this app stores all user-scoped data in **Postgres (Neon)**, not Firestore. The admin Firestore (`adminDb`) is unused. `user_versions`, `user_collections`, and `user_links` are Postgres tables accessed via `getSql()` through `/api/user/*` routes (`apiHandler({ auth: "user" })`). The client loads them with **`@tanstack/react-query` hooks** (see `src/hooks/use-user-versions.ts`), not a Zustand/Firestore store. Locale preference follows this exact pattern.

- **Source of truth:** a Postgres table `user_preferences (user_id, locale, captions_enabled, updated_at)`, accessed via a server module `src/lib/server/user-preferences.ts` and a `/api/user/preferences` route. `captions_enabled` is defined here for sub-project #3; this sub-project only reads/writes `locale`.
- **Cookie mirror:** `NEXT_LOCALE` mirrors the chosen locale so the server resolves locale without a per-request Postgres read.
- **Switch flow:** PUT `/api/user/preferences` (persists to Postgres) → on success set `NEXT_LOCALE` cookie (client-set; non-sensitive) → `router.refresh()` so the server re-renders messages + `dir`.
- **Reconciliation:** on first load the client hook fetches `/api/user/preferences`; if the stored locale differs from the cookie (e.g. a new device), it updates the cookie and refreshes.

---

## Components & files

| File | Purpose |
|---|---|
| `src/i18n/locales.ts` | Locale registry: array of `{ code, name, nativeName, dir, hasAudio }` + helpers `isSupportedLocale`, `resolveNearest(acceptLanguage)`, `DEFAULT_LOCALE`, `getDir(code)`. Single source of truth; adding a locale = add an entry. |
| `src/i18n/request.ts` | next-intl `getRequestConfig` (no-routing): resolves locale from cookie → header → default; loads `messages/<locale>.json`. |
| `messages/{en,es,fr,pt-BR,de,af,ar}.json` | Message catalogs. This sub-project populates **shell/nav** keys only; structure is namespaced for growth (e.g. `nav.*`, `common.*`). |
| `src/app/layout.tsx` | Resolve locale server-side; set `<html lang dir>`; wrap children in `NextIntlClientProvider`. |
| `src/lib/server/postgres.ts` | Add `user_preferences` table to `schemaStatements`. |
| `src/lib/server/user-preferences.ts` | Server module: `getUserPreferences(uid)`, `setUserLocale(uid, locale)` via `getSql()` (mirrors `user-versions.ts`). |
| `src/app/api/user/preferences/route.ts` | `GET` + `PUT` via `apiHandler({ auth: "user", schema })`; validates locale against the registry. |
| `src/lib/validation/schemas.ts` | Add `updateLocaleSchema` (Zod): `{ locale: enum(supported) }`. |
| `src/hooks/use-locale-preference.ts` | `@tanstack/react-query` hook (mirrors `use-user-versions.ts`): fetch/mutate `/api/user/preferences`; on mutate, set `NEXT_LOCALE` cookie + `router.refresh()`. |
| `src/components/LanguageSwitcher.tsx` | Client control listing locales by `nativeName`; on select calls the hook's setter. Rendered on the tutorials page. |
| `src/components/pages/TutorialsPageClient.tsx` | Mount `LanguageSwitcher`; migrate its visible shell strings to `useTranslations` as the proof-of-wiring. |

### Locale registry shape

```ts
export interface LocaleDef {
  code: string;        // 'en', 'pt-BR', 'ar'
  name: string;        // English name: 'Portuguese (Brazil)'
  nativeName: string;  // 'Português (Brasil)', 'العربية'
  dir: 'ltr' | 'rtl';
  hasAudio: boolean;   // VoxCPM2 VO available? (af = false) — consumed by #3/#4
}
```

`hasAudio` lives here now (not used by this sub-project) so the registry is the one place future sub-projects read locale capabilities — avoids a second divergent list.

---

## Error handling & edge cases

- **Unsupported/garbage cookie value** → ignored; fall through to header/default. (Validate against the registry.)
- **Missing message key** → next-intl falls back to the key/default locale; never throws. A missing catalog file falls back to `en`.
- **Postgres unavailable** (per CLAUDE.md failure-design table) → locale still works from cookie/header; the `GET` route surfaces the error and the UI falls back to the cookie/default. Failed writes return a non-2xx the hook reports; the cookie is only set on a successful persist, so SSR and durable state stay consistent.
- **Signed-out / no userId** → `apiHandler({ auth: "user" })` rejects; locale persists via cookie only for the session. (Tutorials are inside the authenticated group, so a userId is normally present.)
- **RTL** → `dir` flips on `<html>`; the app shell (nav, page container, switcher) uses CSS logical properties so it mirrors correctly. Per-page RTL correctness is #2.

---

## Testing

happy-dom + Testing Library (per `bunfig.toml` preload), native `bun:test` assertions (no `@testing-library/jest-dom`).

- **Registry** (`locales.test.ts`): every entry well-formed; `isSupportedLocale` true/false cases; `resolveNearest` maps `pt`, `pt-BR`, `en-US`, `ar-EG` to the right locale and unknown → `en`; exactly one `dir: 'rtl'` (`ar`).
- **Locale resolution** (`request`/`locale` helper test): cookie wins over header; invalid cookie ignored; header-only path; empty → `en`.
- **Switcher** (`LanguageSwitcher.test.tsx`): renders locales by native name; selecting calls the hook setter and reflects the current locale.
- **RTL**: resolving `ar` yields `dir='rtl'` on the document element (snapshot/attribute assertion).
- **Server module** (`user-preferences.test.ts`): mirror `user-versions.test.ts` — `setUserLocale` upserts; `getUserPreferences` returns the row or a default; load via dynamic `await import(...)` inside each test (mock-leak rule).
- **Validation** (`schemas.test.ts` addition): `updateLocaleSchema` accepts supported locales, rejects unknown.

All gates green before done: `bun run typecheck && bun run lint && bun run test && bun run build`.

---

## Dependencies & rollout

- Add `next-intl`; `bun install` then `npm install --package-lock-only` (dependency policy); `bun audit`.
- No behavior change for English users (default + fallback), so this ships safely ahead of full string extraction.
- Acceptance: switching language on the tutorials page changes the shell/nav strings and (for Arabic) flips the app shell to RTL; the choice persists across reloads and across devices for the same account.
