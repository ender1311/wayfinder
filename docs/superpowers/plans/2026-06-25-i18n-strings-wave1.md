# i18n Strings — Wave 1 (App Shell) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Localize the app shell — Navigation, login page, HomePageClient, and the tutorials page — into all 7 locales, and establish catalog conventions + a parity guardrail reused by every later wave.

**Architecture:** Each `"use client"` component calls `useTranslations("<namespace>")` and replaces hardcoded literals (JSX text, `aria-label`, `placeholder`, button text) with `t("key")` / `t("key", { vars })`. Every new key is authored in all 7 `messages/<locale>.json` files in the same change. A catalog-parity test fails the suite if any locale drifts from `en`.

**Tech Stack:** next-intl (already wired, no-routing mode), React 19, TypeScript, Bun test + happy-dom + @testing-library/react.

## Global Constraints

- **Locales (verbatim):** `en, es, fr, pt-BR, de, af, ar`. `en` is the source of truth. EVERY new key MUST exist in ALL 7 catalogs in the same commit — no `en`-only keys (the parity test enforces this).
- **Key naming:** `area.descriptiveCamelCaseKey` (names the role, not the English value). Namespaces this wave: `common.*`, `nav.*`, `login.*`, `home.*`, `tutorials.*`.
- **`common.*`** only for strings reused across ≥2 areas (e.g. `common.logout` if shared); otherwise keep in the area namespace.
- **Translate:** visible JSX text, `aria-label`, `placeholder`, `title` tooltips, button labels. **Do NOT translate:** console logs, the brand name "Wayfinder", single-letter logo "W", route paths, icons.
- **Do NOT migrate** `home-page-data.ts` template/BOOK labels (Wave 4) — only each component's own literals.
- **Translations are authored by the implementer** (machine translation; human QA later). Arabic must be correct Arabic script. The parity test checks presence, not quality.
- **Mock hygiene:** never `mock.module("next-intl")`. Render components inside a REAL `NextIntlClientProvider` with an inline `messages` object.
- **No `@testing-library/jest-dom`** — native `bun:test` assertions.
- **Gates before done:** `bun run typecheck && bun run lint && bun run test && bun run build` green.

---

### Task 1: Catalog-parity guardrail + `common` seed

**Files:**
- Create: `messages/messages.test.ts`
- Modify: `messages/{en,es,fr,pt-BR,de,af,ar}.json` (add a `common` namespace)

**Interfaces:**
- Produces: a parity test that every later task relies on; a `common.*` namespace seeded with shared actions.

- [ ] **Step 1: Write the failing parity test**

```ts
// messages/messages.test.ts
import { describe, expect, it } from "bun:test";
import { SUPPORTED_CODES, DEFAULT_LOCALE } from "@/i18n/locales";

type Json = Record<string, unknown>;

function flatten(obj: Json, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) => {
    const path = prefix ? `${prefix}.${k}` : k;
    return v && typeof v === "object" && !Array.isArray(v)
      ? flatten(v as Json, path)
      : [path];
  });
}

async function loadKeys(locale: string): Promise<string[]> {
  const mod = (await import(`./${locale}.json`)).default as Json;
  return flatten(mod).sort();
}

describe("message catalog parity", () => {
  it("every locale has exactly the same keys as the source (en)", async () => {
    const enKeys = await loadKeys(DEFAULT_LOCALE);
    for (const locale of SUPPORTED_CODES) {
      if (locale === DEFAULT_LOCALE) continue;
      const keys = await loadKeys(locale);
      const missing = enKeys.filter((k) => !keys.includes(k));
      const extra = keys.filter((k) => !enKeys.includes(k));
      expect({ locale, missing, extra }).toEqual({ locale, missing: [], extra: [] });
    }
  });

  it("includes the seeded common.copy key in every locale", async () => {
    for (const locale of SUPPORTED_CODES) {
      const keys = await loadKeys(locale);
      expect(keys).toContain("common.copy");
    }
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `bun test messages/messages.test.ts`
Expected: FAIL — the second test fails (`common.copy` not present); parity test may already pass (only 2 keys exist).

- [ ] **Step 3: Seed `common.*` in all 7 catalogs**

Add a `common` object to each file (keep existing `common.language` / `tutorials.title`). Author each language. English:

```json
// messages/en.json — merge into existing JSON
{
  "common": {
    "language": "Language",
    "copy": "Copy",
    "copied": "Copied",
    "cancel": "Cancel",
    "save": "Save",
    "loading": "Loading"
  },
  "tutorials": { "title": "Tutorials" }
}
```

Author the same six `common.*` keys in `es, fr, pt-BR, de, af, ar` (e.g. es `copy`="Copiar", `copied`="Copiado", `cancel`="Cancelar", `save`="Guardar", `loading`="Cargando", `language`="Idioma"; ar `copy`="نسخ", `copied`="تم النسخ", `cancel`="إلغاء", `save`="حفظ", `loading`="جارٍ التحميل", `language`="اللغة"; and the correct equivalents for fr/pt-BR/de/af). Keep `tutorials.title` as already translated.

- [ ] **Step 4: Run tests to verify they pass**

Run: `bun test messages/messages.test.ts`
Expected: PASS (parity holds; `common.copy` present in all 7).

- [ ] **Step 5: Commit**

```bash
git add messages/messages.test.ts messages/*.json
git commit -m "test(i18n): add catalog-parity guardrail and seed common namespace"
```

---

### Task 2: Localize Navigation

**Files:**
- Modify: `src/components/Navigation.tsx`
- Modify: `messages/{en,es,fr,pt-BR,de,af,ar}.json` (add `nav.*`; reuse `common.logout` if added)
- Test: `src/components/Navigation.test.tsx` (exists — adapt to provider)

**Interfaces:**
- Consumes: `useTranslations` from next-intl; the parity test (Task 1).
- Produces: `nav.*` keys.

**Strings to migrate (the full set in this file):** primary nav labels `Deeplinks`, `Plan Collections` (+ short `Plans`), `Tutorials`, `API Docs` (+ short `API`); sub-item labels `DeepLink Builder`, `Prayer Builder`, `Audio Bible`, `Deeplink Inventory`, `Custom QR`; section label `Deeplinks`; tagline `YouVersion growth`; fallback display name `YouVersion teammate`; `Logout`; aria-labels `Open navigation menu`, `Close navigation menu`, `Main navigation`. Do NOT translate `Wayfinder`, `W`, the `icon` glyphs, or `href`s.

- [ ] **Step 1: Add `nav.*` keys to all 7 catalogs**

English keys to add under a new `nav` namespace (author all 7 languages for each):
`nav.deeplinks` ("Deeplinks"), `nav.planCollections` ("Plan Collections"), `nav.planCollectionsShort` ("Plans"), `nav.tutorials` ("Tutorials"), `nav.apiDocs` ("API Docs"), `nav.apiDocsShort` ("API"), `nav.deeplinkBuilder` ("DeepLink Builder"), `nav.prayerBuilder` ("Prayer Builder"), `nav.audioBible` ("Audio Bible"), `nav.deeplinkInventory` ("Deeplink Inventory"), `nav.customQr` ("Custom QR"), `nav.sectionDeeplinks` ("Deeplinks"), `nav.tagline` ("YouVersion growth"), `nav.fallbackUser` ("YouVersion teammate"), `nav.logout` ("Logout"), `nav.openMenu` ("Open navigation menu"), `nav.closeMenu` ("Close navigation menu"), `nav.mainNav` ("Main navigation").

- [ ] **Step 2: Update the failing test**

Adapt `Navigation.test.tsx` so each `render(<Navigation .../>)` is wrapped in a real provider, and add an assertion that a label comes from the catalog. Wrapper helper to add at the top of the test:

```tsx
import { NextIntlClientProvider } from "next-intl";

const navMessages = {
  nav: {
    deeplinks: "Deeplinks", planCollections: "Plan Collections", planCollectionsShort: "Plans",
    tutorials: "Tutorials", apiDocs: "API Docs", apiDocsShort: "API",
    deeplinkBuilder: "DeepLink Builder", prayerBuilder: "Prayer Builder", audioBible: "Audio Bible",
    deeplinkInventory: "Deeplink Inventory", customQr: "Custom QR", sectionDeeplinks: "Deeplinks",
    tagline: "YouVersion growth", fallbackUser: "YouVersion teammate", logout: "Logout",
    openMenu: "Open navigation menu", closeMenu: "Close navigation menu", mainNav: "Main navigation",
  },
};

function renderNav(ui: React.ReactElement) {
  return render(
    <NextIntlClientProvider locale="en" messages={navMessages}>{ui}</NextIntlClientProvider>,
  );
}
```

Replace existing `render(...)` calls in the file with `renderNav(...)`, and add one assertion, e.g. that the "Open navigation menu" toggle is found by its translated `aria-label`. Keep the existing signOut/drawer assertions intact.

- [ ] **Step 3: Run the test to verify it fails**

Run: `bun test src/components/Navigation.test.tsx`
Expected: FAIL — component still renders hardcoded strings / `useTranslations` throws without provider (now provided) but keys not yet wired.

- [ ] **Step 4: Migrate Navigation.tsx**

Add `import { useTranslations } from "next-intl";`. Inside the component add `const t = useTranslations("nav");`. The `navItems`/`apiDocsItem`/`linkGeneratorSubItems` arrays currently embed English `label`s — convert them to carry a `key` (or map at render time) and render `t(item.key)`. Example pattern for the primary items:

```tsx
const navItems = [
  { href: "/", key: "deeplinks", shortKey: "deeplinks" },
  { href: "/plans", key: "planCollections", shortKey: "planCollectionsShort" },
  { href: "/tutorials", key: "tutorials", shortKey: "tutorials" },
] as const;
const apiDocsItem = { href: "/api-docs", key: "apiDocs", shortKey: "apiDocsShort" } as const;

const linkGeneratorSubItems = [
  { href: "/", key: "deeplinkBuilder", icon: "⟶" },
  { href: "/prayer-builder", key: "prayerBuilder", icon: "✦" },
  { href: "/audio-bible", key: "audioBible", icon: "♪" },
  { href: "/inventory", key: "deeplinkInventory", icon: "≡" },
  { href: "/custom-qr", key: "customQr", icon: "◎" },
] as const;
```

Then render `{t(item.key)}` / `{t(sub.key)}`, replace the `Deeplinks` section labels with `{t("sectionDeeplinks")}`, `YouVersion growth` → `{t("tagline")}`, the `'YouVersion teammate'` fallback → `t("fallbackUser")`, both `Logout` buttons → `{t("logout")}`, and the three aria-labels → `t("openMenu")` / `t("closeMenu")` / `t("mainNav")`. Leave `Wayfinder`, `W`, icons, and hrefs as-is.

- [ ] **Step 5: Run the test + parity + typecheck**

Run: `bun test src/components/Navigation.test.tsx messages/messages.test.ts && bun run typecheck`
Expected: PASS (component test green; parity green; types OK).

- [ ] **Step 6: Commit**

```bash
git add src/components/Navigation.tsx src/components/Navigation.test.tsx messages/*.json
git commit -m "feat(i18n): localize Navigation into all locales"
```

---

### Task 3: Localize the login page

**Files:**
- Modify: `src/app/login/page.tsx`
- Modify: `messages/{en,es,fr,pt-BR,de,af,ar}.json` (add `login.*`)
- Test: `src/app/login/page.test.tsx` (create)

**Interfaces:**
- Consumes: `useTranslations`; parity test.
- Produces: `login.*` keys.

**Strings to migrate (full set):** Loading state — kicker `YouVersion growth tools`, `Welcome to Wayfinder.`, lead `Launch-ready deeplinks, plan discovery, and prayer workflows in one place.`, `Loading your workspace`, `Verifying your YouVersion session.`. Signed-out state — kicker `Wayfinder by YouVersion`, heading `Build trusted campaign paths with less friction.`, lead `Wayfinder gives internal teams a consistent place to generate Branch links, package prayer experiences, and inspect plan collections across languages.`, pills `Branch creation`/`QR exports`/`Plan browsing`, stat labels/values/copy (`Direct`/`Links`/`From campaign idea to shareable destination.`, `Global`/`Plans`/`Collections and languages in one searchable flow.`, `Ready`/`Prayer`/`Author once, validate length, then ship cleanly.`), eyebrow `Internal access`, heading `Sign in to your workspace`, the description with the allowlisted domains, feature cards (`One source of truth` + body, `Built for campaign speed` + body), the unauthorized banner `Your account is not authorized to use this application.`, button `Sign in with Google` and busy `Signing in...`, `Secure access for YouVersion teammates only`, and the Proverbs line. Keep `Wayfinder` brand and the domain literals `@youversion.com, @uversion.com, @life.church` untranslated (interpolate them via a var so the surrounding sentence translates).

- [ ] **Step 1: Add `login.*` keys to all 7 catalogs**

Author all 7 languages for each key. Use this English set (names abbreviated here; use full descriptive keys): `login.loadingKicker`, `login.welcomeHeading`, `login.welcomeLead`, `login.loadingHeading`, `login.loadingBody`, `login.kicker`, `login.heading`, `login.lead`, `login.pillBranch`, `login.pillQr`, `login.pillPlans`, `login.statDirectLabel`, `login.statDirectValue`, `login.statDirectCopy`, `login.statGlobalLabel`, `login.statGlobalValue`, `login.statGlobalCopy`, `login.statReadyLabel`, `login.statReadyValue`, `login.statReadyCopy`, `login.eyebrow`, `login.signInHeading`, `login.accountHelp` (with `{domains}` ICU var), `login.featureTruthTitle`, `login.featureTruthBody`, `login.featureSpeedTitle`, `login.featureSpeedBody`, `login.unauthorized`, `login.signInButton`, `login.signingIn`, `login.secureAccess`, `login.proverbs`.

For `login.accountHelp` use an ICU variable so the bolded domains stay literal: en = `"Use your YouVersion work account ({domains}) to access Wayfinder."` and render `t("accountHelp", { domains: <strong>@youversion.com, @uversion.com, @life.church</strong> })` via `t.rich` (next-intl rich text) OR split into `login.accountHelpPrefix` + literal domains + `login.accountHelpSuffix`. Prefer `t.rich` with a `domains` chunk.

- [ ] **Step 2: Write the failing test**

```tsx
// src/app/login/page.test.tsx
import { describe, expect, it } from "bun:test";
import { render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import LoginPage from "./page";

const messages = {
  login: { heading: "Build trusted campaign paths with less friction.", signInButton: "Sign in with Google" },
};

describe("LoginPage", () => {
  it("renders the localized sign-in button", () => {
    const { getByText } = render(
      <NextIntlClientProvider locale="en" messages={messages}>
        <LoginPage />
      </NextIntlClientProvider>,
    );
    // Signed-out state renders the button text from the catalog.
    expect(getByText("Sign in with Google")).toBeDefined();
  });
});
```

(If `useAuth`/`useSearchParams` need stubbing to reach the signed-out branch in happy-dom, mock the narrow seams `@/providers/AuthProvider` and `next/navigation` — those are not exercised for real by other tests of these modules; do NOT mock next-intl.)

- [ ] **Step 3: Run the test to verify it fails**

Run: `bun test src/app/login/page.test.tsx`
Expected: FAIL — button still hardcoded / provider keys unused.

- [ ] **Step 4: Migrate login/page.tsx**

Add `const t = useTranslations("login");` in `LoginContent` (and a `t` in the loading branch — both are inside `LoginContent`, so one `t` covers both). Replace each literal listed above with `t("...")`; use `t.rich("accountHelp", { domains: (chunks) => <span className="font-semibold text-charcoal">@youversion.com, @uversion.com, @life.church</span> })` for the domain sentence. Keep the `order-*` responsive classes (from the recent mobile fix), `Suspense`, and auth logic unchanged.

- [ ] **Step 5: Run test + parity + typecheck**

Run: `bun test src/app/login/page.test.tsx messages/messages.test.ts && bun run typecheck`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/app/login/page.tsx src/app/login/page.test.tsx messages/*.json
git commit -m "feat(i18n): localize the login page into all locales"
```

---

### Task 4: Localize HomePageClient

**Files:**
- Modify: `src/components/pages/HomePageClient.tsx`
- Modify: `messages/{en,es,fr,pt-BR,de,af,ar}.json` (add `home.*`)
- Test: `src/components/pages/HomePageClient.test.tsx` (create if absent)

**Interfaces:**
- Consumes: `useTranslations`; parity test.
- Produces: `home.*` keys.

**Scope:** Migrate every user-facing literal that lives in `HomePageClient.tsx` itself — section headings, field labels, button text, helper/empty-state text, `aria-label`s, and `placeholder`s. **Do NOT** migrate values that come from `@/lib/data/home-page-data.ts` (template labels, `BOOKS`, partner labels) — those are Wave 4 and stay English.

- [ ] **Step 1: Enumerate + add `home.*` keys to all 7 catalogs**

Read `src/components/pages/HomePageClient.tsx` and collect every hardcoded user-facing string defined in the file (not imported from data). For each, add a `home.<descriptiveKey>` to all 7 catalogs with authored translations. Examples of the kinds of keys expected (use the file's actual text): `home.campaignNameLabel`, `home.campaignNamePlaceholder`, `home.templateSectionHeading`, `home.generateButton`, `home.copyLinkButton`, `home.qrDownloadButton`, `home.emptyState`, etc. Author all 7 languages per key.

- [ ] **Step 2: Write the failing test**

```tsx
// src/components/pages/HomePageClient.test.tsx
import { describe, expect, it } from "bun:test";
import { render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import HomePageClient from "./HomePageClient";

// Use one stable, definitely-present key for the smoke assertion.
const messages = { home: { campaignNameLabel: "Campaign name" } };

describe("HomePageClient i18n", () => {
  it("renders a localized label from the home catalog", () => {
    const { getByText } = render(
      <NextIntlClientProvider locale="en" messages={messages}>
        <HomePageClient />
      </NextIntlClientProvider>,
    );
    expect(getByText("Campaign name")).toBeDefined();
  });
});
```

Adjust the asserted key/text to a real label you migrated. If `HomePageClient` needs provider/store stubs to render in happy-dom, mock those narrow seams (e.g. react-query or a store hook it uses) — never next-intl.

- [ ] **Step 3: Run the test to verify it fails**

Run: `bun test src/components/pages/HomePageClient.test.tsx`
Expected: FAIL.

- [ ] **Step 4: Migrate HomePageClient.tsx**

Add `const t = useTranslations("home");` and replace each in-file literal with `t("key")` / `t("key", { vars })`. Leave imports from `home-page-data.ts` rendering their English values (Wave 4). Preserve all logic/hooks.

- [ ] **Step 5: Run test + parity + typecheck**

Run: `bun test src/components/pages/HomePageClient.test.tsx messages/messages.test.ts && bun run typecheck`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/components/pages/HomePageClient.tsx src/components/pages/HomePageClient.test.tsx messages/*.json
git commit -m "feat(i18n): localize HomePageClient (own strings) into all locales"
```

---

### Task 5: Localize the tutorials page + full gate

**Files:**
- Modify: `src/components/pages/TutorialsPageClient.tsx`
- Modify: `messages/{en,es,fr,pt-BR,de,af,ar}.json` (extend `tutorials.*`)

**Interfaces:**
- Consumes: `useTranslations("tutorials")` (already imported for `title`); parity test.

**Scope (full set in this file):** the lead/description (`Short, friendly walkthroughs for every tool. Watch one, then try it yourself — each clip is under a minute, with narration and captions.`), the `Learn Wayfinder in a minute` title (currently `PageHero title`), the count line `N guides · sound on for narration` (ICU plural on `count`), orientation toggle labels (`Landscape`/`Portrait`) + its `aria-label` `Video orientation`, and the per-tutorial `title`/`blurb`/`steps[]` text in the in-file `TUTORIALS` array. Keep `slug`s and asset paths unchanged.

- [ ] **Step 1: Extend `tutorials.*` in all 7 catalogs**

Add (authoring all 7 languages): `tutorials.heroTitle` ("Learn Wayfinder in a minute"), `tutorials.lead` (the description), `tutorials.guideCount` (ICU: `"{count, plural, one {# guide · sound on for narration} other {# guides · sound on for narration}}"` — translate the words per locale), `tutorials.orientationLabel` ("Video orientation"), `tutorials.landscape` ("Landscape"), `tutorials.portrait` ("Portrait"), and per-tutorial keys keyed by slug, e.g. `tutorials.items.deeplink-builder.title` / `.blurb` / `.steps` (steps as an array via `t.raw` or numbered keys). For the 6 tutorials' `title`/`blurb`/`steps`, add nested keys under `tutorials.items.<slug>`.

- [ ] **Step 2: Write the failing test**

```tsx
// extend or create src/components/pages/TutorialsPageClient.test.tsx
import { describe, expect, it } from "bun:test";
import { render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import TutorialsPageClient from "./TutorialsPageClient";

const messages = {
  tutorials: {
    title: "Tutorials", heroTitle: "Learn Wayfinder in a minute",
    lead: "Short, friendly walkthroughs for every tool.",
    guideCount: "{count, plural, one {# guide · sound on for narration} other {# guides · sound on for narration}}",
    orientationLabel: "Video orientation", landscape: "Landscape", portrait: "Portrait",
    items: { "deeplink-builder": { title: "DeepLink Builder", blurb: "b", steps: ["s1"] } },
  },
};

describe("TutorialsPageClient i18n", () => {
  it("renders the localized hero title and orientation labels", () => {
    const { getByText, getAllByText } = render(
      <NextIntlClientProvider locale="en" messages={messages}>
        <TutorialsPageClient />
      </NextIntlClientProvider>,
    );
    expect(getByText("Learn Wayfinder in a minute")).toBeDefined();
    expect(getAllByText("Landscape").length).toBeGreaterThan(0);
  });
});
```

(Provide a full `items` map for all 6 slugs in the test messages if the component renders all tutorials, or assert only the hero/orientation strings to keep the test light. Mock narrow non-next-intl seams only if needed for render.)

- [ ] **Step 3: Run the test to verify it fails**

Run: `bun test src/components/pages/TutorialsPageClient.test.tsx`
Expected: FAIL.

- [ ] **Step 4: Migrate TutorialsPageClient.tsx**

Replace `PageHero title="Learn Wayfinder in a minute"` → `title={t("heroTitle")}`, `description="..."` → `t("lead")`; the count `<p>` → `t("guideCount", { count: TUTORIALS.length })`; the `ORIENTATIONS` labels and the `aria-label="Video orientation"` → `t("landscape")`/`t("portrait")`/`t("orientationLabel")`; and render each tutorial's `title`/`blurb`/`steps` from `t(\`items.${slug}.title\`)` etc. (use `t.raw(\`items.${slug}.steps\`)` for the array). The `eyebrow={t("title")}` from the prior change stays.

- [ ] **Step 5: Run targeted tests + ALL gates**

Run: `bun run typecheck && bun run lint && bun run test && bun run build`
Expected: all PASS — parity test green (all 7 locales complete), suite green, build green.

- [ ] **Step 6: Manual verification**

`bun run dev`, open `/tutorials` and `/`, switch locale to Spanish/French/Arabic → nav, login, home chrome, and the tutorials page text all translate; English unchanged; home template/book labels remain English (Wave 4); Arabic renders (RTL polish is Wave 5).

- [ ] **Step 7: Commit**

```bash
git add src/components/pages/TutorialsPageClient.tsx src/components/pages/TutorialsPageClient.test.tsx messages/*.json
git commit -m "feat(i18n): localize the tutorials page into all locales"
```

---

## Self-Review

**Spec coverage:** conventions/namespaces (Task 1 + global constraints) ✓; parity guardrail test (Task 1) ✓; Navigation (Task 2) ✓; login (Task 3) ✓; HomePageClient own strings, data deferred (Task 4) ✓; tutorials page incl. TUTORIALS array (Task 5) ✓; all-7-locales-per-key enforced by parity test + global constraint ✓; real-provider tests / no next-intl mock ✓; api-docs excluded (not in any task) ✓; RTL deferred (not in scope) ✓.

**Placeholder scan:** Tasks 1–3 and 5 give concrete key lists + the parity test in full. Task 4 (HomePageClient, ~127 strings) and the per-file string lists intentionally instruct the implementer to enumerate the file's literals rather than reproducing all ~280 strings × 7 languages inline — this is a mechanical translation migration where the guardrail is the parity test + typecheck + visual check, not per-string plan code. Each task names its namespace, pattern, representative keys, and exact verification commands.

**Type consistency:** `useTranslations("<ns>")` usage consistent; namespaces `common`/`nav`/`login`/`home`/`tutorials` consistent across tasks; the parity test (`messages/messages.test.ts`) referenced by every task's verification; `NextIntlClientProvider`-wrapped tests consistent with the mock-hygiene rule from sub-project #1.
