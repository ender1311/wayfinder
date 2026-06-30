# App String Localization — Wave 1 (App Shell) Design Spec

**Date:** 2026-06-25
**Status:** Approved (design) — ready for implementation planning
**Sub-project:** #2, Wave 1 of the App Localization & Tutorial Video program.

---

## Program context

Sub-project #1 (i18n foundation: next-intl no-routing, locale registry, Postgres-backed per-account locale, `LanguageSwitcher`, `<html lang dir>`) is **merged**. Switching locale already works; what's missing is that almost no UI text is in the catalogs yet (only `common.language` + `tutorials.title`).

Sub-project #2 extracts the app's ~2,250 hardcoded UI strings into message catalogs and machine-translates them to all 7 locales. It is too large for one spec, so it's split into **waves**, each its own spec → plan → ship:

1. **Wave 1 (this spec):** catalog conventions + a catalog-parity guardrail test + migrate the **app shell** — `Navigation`, `login` page, `HomePageClient` (DeepLink Builder), and the `TutorialsPageClient` (small, already partially migrated).
2. **Wave 2:** Prayer Builder, Audio Bible, Custom QR pages.
3. **Wave 3:** Plans area (`PlansPageClient` + ~15 `plans/*` components).
4. **Wave 4:** Inventory + admin pages + **data-file display text**. Bible book names are sourced from the **YouVersion platform API** (canonical localized names), NOT machine-translated; other data labels (templates, inventory copy, categories, braze endpoints) are machine-translated.
5. **Wave 5:** dedicated **Arabic RTL** sweep — convert directional Tailwind/CSS to logical properties (`ms/me/ps/pe/start/end`), fix `globals.css`, test every page in `ar`.

**Excluded:** `src/app/api-docs/page.tsx` (~667 strings of internal developer API reference) stays English by decision.

---

## Goal (Wave 1)

Make switching locale visibly translate the **app shell** — navigation, the login page, the home/DeepLink Builder page, and the tutorials page — into all 7 languages, and establish the catalog conventions + drift guardrail that every later wave reuses.

## Non-goals (Wave 1)

- Other pages (prayer/audio/QR/plans/inventory/admin) — later waves.
- **Data-file** display text, including the home page's template labels and Bible book names from `home-page-data.ts` — deferred to Wave 4. In Wave 1 the home page's *own* JSX text is translated; its data-driven labels remain English (graceful fallback) until Wave 4.
- RTL layout fixes — Wave 5.
- api-docs — excluded.

---

## Conventions (established here, reused by all waves)

### Catalog structure
- One JSON file per locale at repo root `messages/<locale>.json` (already exists for all 7).
- **Namespaces** group keys by area: `common.*` (cross-cutting), `nav.*`, `login.*`, `home.*`. Later waves add `prayer.*`, `audio.*`, `qr.*`, `plans.*`, `inventory.*`, `admin.*`.
- **`common.*`** holds genuinely shared strings (e.g. `common.save`, `common.cancel`, `common.copy`, `common.copied`, `common.language`, `common.loading`). A string goes in `common` only when reused across ≥2 areas; otherwise it lives in its area namespace (avoids a dumping-ground `common`).

### Key naming
- `area.descriptiveCamelCaseKey` — e.g. `login.signInButton`, `login.heading`, `nav.tutorials`, `home.campaignNameLabel`. Keys name the string's *role*, not its English value (so re-wording English doesn't force a key rename).

### Message format
- Use ICU for interpolation and plurals via next-intl: `t("home.guideCount", { count })` → `"{count, plural, one {# guide} other {# guides}}"`. No string concatenation in components.

### What counts as a translatable string
- Visible JSX text, `aria-label`, `placeholder`, `title` tooltips, and button labels. Console logs and non-user-facing strings are NOT translated.

### Translation production
- For every new key, all 7 locale values are authored in the same change (machine translation; `en` is source of truth). Human QA happens later. No key may ship in `en` only — the parity test (below) enforces this.

---

## Wave 1 scope — files migrated

| File | What gets migrated |
|---|---|
| `src/components/Navigation.tsx` | nav item labels + short labels, submenu labels, user-menu text (e.g. Logout), mobile-menu `aria-label`. → `nav.*` |
| `src/app/login/page.tsx` | both states (loading + signed-out): headings, lead copy, pills, stat-card labels, feature-card text, the sign-in button (incl. "Signing in…"), the unauthorized banner, secure-access line, Proverbs line. → `login.*` |
| `src/components/pages/HomePageClient.tsx` | the page's own JSX strings, `aria-label`s, and `placeholder`s (campaign/label fields, section headings, button labels, helper/empty text). Template/BOOK labels from `home-page-data.ts` stay English (Wave 4). → `home.*` |
| `src/components/pages/TutorialsPageClient.tsx` | remaining page chrome — page lead/description, "N guides · sound on for narration" (ICU plural), orientation toggle labels + `aria-label`, and the per-tutorial `title`/`blurb`/`steps` text in the `TUTORIALS` array. Extends the existing `tutorials.*` namespace (already has `tutorials.title`). |

---

## Architecture / mechanics

- Each target component is already `"use client"`, so it calls `const t = useTranslations("<namespace>")` and replaces literals with `t("key")` / `t("key", { ...vars })`.
- New keys are added to **all 7** `messages/*.json` in the same change.
- `login/page.tsx` keeps its existing `Suspense`/auth logic untouched; only display literals change.
- No new runtime dependencies (next-intl already installed).

## Guardrail: catalog-parity test

A single test (`messages/messages.test.ts`) that:
- loads all 7 `messages/<locale>.json`,
- flattens nested keys to dot-paths,
- asserts every non-`en` locale has **exactly** the same key set as `en` (no missing, no extra).

This fails CI the moment any wave adds an `en` key without translating it everywhere — the core defense against partial-translation drift. Written once, in Wave 1.

## Testing

happy-dom + Testing Library, native `bun:test` (no `@testing-library/jest-dom`). Per the mock-leak rule, components are rendered inside a **real** `NextIntlClientProvider` with a small inline `messages` object — next-intl is never `mock.module()`-ed.

- **Parity test** (above).
- **Navigation test:** render inside `NextIntlClientProvider` (locale `en`, minimal `nav` messages); assert a nav label renders from the catalog (e.g. the Tutorials item shows `nav.tutorials`'s value).
- **Login test:** render the signed-out state inside the provider; assert the sign-in button shows `login.signInButton` and the heading shows `login.heading`.
- Existing `Navigation.test.tsx` / login coverage must still pass (wrap renders in the provider as needed).

## Error handling / edge cases

- Missing key → next-intl falls back (shows key/`en`); the parity test prevents this in practice.
- ICU plural correctness for `home.guideCount`-style counts verified by a rendered assertion in the home/nav test where applicable.
- No behavior change for English users (English is source + fallback).

## Verification (Wave 1 done)

- `bun run typecheck && bun run lint && bun run test && bun run build` green.
- Manual: switch locale to Spanish/French/Arabic → nav, login, and home chrome translate; English unchanged; (home template/book labels still English, as designed). Arabic text renders (RTL layout polish is Wave 5).

## Acceptance

Navigation, the login page, and the home page's own chrome are fully localized across all 7 catalogs; the parity test guards future drift; conventions are documented in this spec for Waves 2–5.
