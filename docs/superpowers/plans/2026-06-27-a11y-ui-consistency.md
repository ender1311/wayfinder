# A11y + UI Consistency Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix 8 confirmed accessibility and UI-consistency findings (M5, M7, L5, L6, L7, L8, L13, L14) on branch `feat/theme-nav-enterprise`.

**Architecture:** Each finding maps to one focused task. Tasks that touch i18n catalogs follow a shared convention: add the English key first, then mirror it verbatim to all 6 non-English catalogs in the same commit. The Toggle component (M5) is a new shared primitive; downstream consumers import it. M7 restructures PlansList card markup to eliminate nested interactive elements. L5 introduces amber/warning tokens in globals.css then replaces hardcoded hex across 8 files. All other tasks are surgical single-file edits.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, next-intl, bun test, @testing-library/react with happy-dom.

## Global Constraints

- Framework: Next.js 16 (App Router), React 19, TypeScript strict mode.
- Test runner: `bun test`; assertion library: native `bun:test` (`expect`, `it`, `describe`, `mock`). Do NOT use jest/vitest matchers. Do NOT use `@testing-library/jest-dom`.
- i18n: `next-intl`. Tests render with real `NextIntlClientProvider` (locale="en"). NEVER `mock.module("next-intl")`.
- Parity rule: adding any key to `messages/en.json` requires the identical path in all 6 non-English catalogs (`ar`, `de`, `es`, `fr`, `pt-BR`, `af`) — the `messages.test.ts` parity test enforces this.
- Styling: Tailwind CSS 4 with custom tokens defined in `src/app/globals.css` `@theme {}` / `:root {}`. Semantic class names are defined in the same file as plain CSS rules (`.yv-button-primary`, `.yv-banner-*`, etc.).
- Focus style: never use bare `focus:outline-none` or `outline: none` without a replacement. The design-system replacement is `focus-visible:shadow-[var(--yv-focus-shadow)]` (or `focus-visible { box-shadow: var(--yv-focus-shadow) }` in plain CSS).
- All changes to functional components in `src/components/` must be on `"use client"` files.
- Do NOT push. Do NOT open an MR.
- Commit logically after each task passes all gates.
- Run `bun run typecheck && bun run lint && bun run test && bun run build` before each commit.

---

### Task 1: M5 — Extract shared `Toggle` component

**Files:**
- Create: `src/components/Toggle.tsx`
- Create: `src/components/Toggle.test.tsx`
- Modify: `src/components/pages/AudioBiblePageClient.tsx` (line 176-195)
- Modify: `src/components/BrazeLiquidBuilder.tsx` (line 157-178)

**Interfaces:**
- Produces: `export interface ToggleProps { checked: boolean; onChange: () => void; label: string; id?: string }` and `export function Toggle(props: ToggleProps): JSX.Element`
- Consumes: Nothing from other tasks.

- [ ] **Step 1: Write the failing test**

Create `src/components/Toggle.test.tsx`:

```tsx
import { describe, expect, it, mock } from "bun:test";
import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { Toggle } from "./Toggle";

function setup(overrides: Partial<{ checked: boolean; onChange: () => void; label: string }> = {}) {
  const props = {
    checked: overrides.checked ?? false,
    onChange: overrides.onChange ?? mock(() => {}),
    label: overrides.label ?? "Enable feature",
  };
  render(
    <NextIntlClientProvider locale="en" messages={{}}>
      <Toggle {...props} />
    </NextIntlClientProvider>,
  );
  return props;
}

describe("Toggle", () => {
  it("renders a switch with the correct role", () => {
    setup();
    expect(screen.getByRole("switch")).toBeDefined();
  });

  it("reflects checked=false as aria-checked=false", () => {
    setup({ checked: false });
    expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("false");
  });

  it("reflects checked=true as aria-checked=true", () => {
    setup({ checked: true });
    expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("true");
  });

  it("has an accessible name via aria-label", () => {
    setup({ label: "Audio toggle" });
    expect(screen.getByRole("switch", { name: "Audio toggle" })).toBeDefined();
  });

  it("calls onChange when clicked", () => {
    const onChange = mock(() => {});
    setup({ onChange });
    fireEvent.click(screen.getByRole("switch"));
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd /Users/danluk/repos/wayfinder && bun test src/components/Toggle.test.tsx
```

Expected: FAIL — "Cannot find module './Toggle'"

- [ ] **Step 3: Implement `src/components/Toggle.tsx`**

```tsx
'use client';

interface ToggleProps {
  checked: boolean;
  onChange: () => void;
  label: string;
  id?: string;
}

export function Toggle({ checked, onChange, label, id }: ToggleProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent outline-none transition-colors duration-200 focus-visible:shadow-[var(--yv-focus-shadow)] ${
        checked ? 'bg-ink' : 'bg-[#dddbdb]'
      }`}
    >
      <span
        aria-hidden="true"
        className={`inline-block h-5 w-5 transform rounded-full bg-off-white transition duration-200 ${
          checked ? 'translate-x-5 rtl:-translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
cd /Users/danluk/repos/wayfinder && bun test src/components/Toggle.test.tsx
```

Expected: All 5 tests PASS.

- [ ] **Step 5: Replace inline toggle in `AudioBiblePageClient.tsx`**

In `src/components/pages/AudioBiblePageClient.tsx`, add import at top:
```tsx
import { Toggle } from '@/components/Toggle';
```

Replace the existing `<button role="switch" ...>` block at line ~176–195:
```tsx
{/* BEFORE (remove): */}
<button
  type="button"
  role="switch"
  aria-checked={audio}
  onClick={() => setAudio((v) => !v)}
  className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${
    audio ? 'bg-ink' : 'bg-[#dddbdb]'
  }`}
>
  <span
    className={`inline-block h-5 w-5 transform rounded-full bg-off-white transition duration-200 ${
      audio ? 'translate-x-5' : 'translate-x-0'
    }`}
  />
</button>
```

```tsx
{/* AFTER: */}
<Toggle
  checked={audio}
  onChange={() => setAudio((v) => !v)}
  label={t('audioToggleLabel')}
/>
```

- [ ] **Step 6: Replace inline toggle in `BrazeLiquidBuilder.tsx`**

In `src/components/BrazeLiquidBuilder.tsx`, add import at top:
```tsx
import { Toggle } from '@/components/Toggle';
```

Replace the existing `<button role="switch" ...>` block at line ~158–172:
```tsx
{/* BEFORE (remove): */}
<button
  type="button"
  role="switch"
  aria-checked={multiSetMode}
  onClick={() => setMultiSetMode((v) => !v)}
  className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${
    multiSetMode ? 'bg-ink' : 'bg-[#dddbdb]'
  }`}
>
  <span
    className={`inline-block h-5 w-5 transform rounded-full bg-off-white transition duration-200 ${
      multiSetMode ? 'translate-x-5' : 'translate-x-0'
    }`}
  />
</button>
```

```tsx
{/* AFTER: */}
<Toggle
  checked={multiSetMode}
  onChange={() => setMultiSetMode((v) => !v)}
  label={tBL('multiSetModeLabel')}
/>
```

- [ ] **Step 7: Run full gate**

```bash
cd /Users/danluk/repos/wayfinder && bun run typecheck && bun run lint && bun run test && bun run build
```

Expected: All pass.

- [ ] **Step 8: Commit**

```bash
cd /Users/danluk/repos/wayfinder && git add src/components/Toggle.tsx src/components/Toggle.test.tsx src/components/pages/AudioBiblePageClient.tsx src/components/BrazeLiquidBuilder.tsx && git commit -m "$(cat <<'EOF'
a11y(M5): extract shared Toggle component with focus-visible + RTL + aria-label

Replaces two near-duplicate inline role=switch buttons (AudioBiblePageClient,
BrazeLiquidBuilder) that had focus:outline-none with no replacement and no
accessible name. New Toggle emits aria-label, focus-visible shadow, and
rtl:-translate-x-5 thumb. Tests verify role, aria-checked, accessible name,
and onChange.
EOF
)"
```

---

### Task 2: M7 — Fix nested interactive plan card

**Files:**
- Modify: `src/components/plans/PlansList.tsx` (lines 309–368)

**Interfaces:**
- Consumes: `openModal(plan, language)` — already defined at line 193. `quickCopy(plan, event)` — already defined at line 201.
- Produces: No external interface changes.

The fix: convert the outer `<div role="button">` to a real `<button>` (or keep `<div>` with `role="button"` and `tabIndex`) but move the quick-copy `<button>` OUT of the clickable region — make it a sibling element absolutely positioned over the card rather than a child of the clickable region. This eliminates the nested-interactive violation without changing visual output.

The `event.currentTarget !== event.target` guard at line 317 was only needed because click events bubbled from the nested button. Once the copy button is a sibling, the guard becomes unnecessary and can be removed.

- [ ] **Step 1: Restructure the card in `PlansList.tsx`**

Find the card block (lines 308–368) and rewrite it. The outer element becomes a `<div className="group relative ...">` containing both a `<button>` for the card body (the whole click target) and a sibling `<button>` for quick-copy absolutely positioned in the top-right corner.

The existing card `<div>` has `className="group yv-card-lift yv-rise-in relative flex cursor-pointer flex-col rounded-[var(--yv-radius-card)] border border-border bg-cream p-4 text-start transition hover:border-[var(--yv-border-interactive)] hover:bg-[rgba(18,18,18,0.04)]"` — move all visual classes to the inner card `<button>`, and keep only `relative` on the wrapping `<div>`.

Replace the entire block with:

```tsx
<div
  key={plan.id}
  className="group yv-rise-in relative"
  style={{ animationDelay: `${Math.min(index, 12) * 40}ms` }}
>
  {/* Quick Copy Button — sibling of card body, NOT nested inside it */}
  <button
    type="button"
    className="absolute end-2 top-2 z-10 rounded-full border border-border bg-cream p-2 text-muted opacity-0 transition hover:bg-[rgba(18,18,18,0.06)] hover:text-charcoal group-hover:opacity-100"
    onClick={(e) => quickCopy(plan, e)}
    aria-label={t('copyPlanUrlAriaLabel')}
    title={t('copyUrlTitle')}
  >
    {copiedPlanId === plan.id ? (
      <svg className="yv-pop h-4 w-4 text-green-600" fill="currentColor" viewBox="0 0 20 20">
        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
      </svg>
    ) : (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
      </svg>
    )}
  </button>

  {/* Card body — sole interactive region */}
  <button
    type="button"
    className="yv-card-lift flex w-full cursor-pointer flex-col rounded-[var(--yv-radius-card)] border border-border bg-cream p-4 text-start transition hover:border-[var(--yv-border-interactive)] hover:bg-[rgba(18,18,18,0.04)]"
    onClick={() => openModal(plan, language)}
  >
    <div className="mb-2 flex items-center gap-2 pe-8">
      <span className="rounded-full bg-[#FEF5EB] px-2.5 py-1 text-xs font-semibold text-[#975C11]">
        ★ {plan.rating.toFixed(2)}
      </span>
      <span className="rounded-full bg-[#E7F2FD] px-2.5 py-1 text-xs font-semibold text-[#29537A]">
        {hasDays ? t('planDays', { days: plan.days! }) : t('planDaysUnknown')}
      </span>
    </div>

    {plan.title && (
      <h4 className="mb-1 line-clamp-2 text-sm font-semibold text-charcoal">
        {plan.title}
      </h4>
    )}

    {plan.description && (
      <p className="mb-3 line-clamp-2 flex-1 text-xs text-muted">
        {plan.description}
      </p>
    )}

    <div className="mt-auto text-xs font-semibold text-charcoal">
      {t('viewDetails')} &rarr;
    </div>
  </button>
</div>
```

Note: the `key={plan.id}` moves to the outer `<div>`. Remove `role="button"`, `tabIndex`, the old `onKeyDown` handler (browsers give a real `<button>` keyboard activation for free), and the `event.currentTarget !== event.target` guard — they are no longer needed.

- [ ] **Step 2: Run full gate**

```bash
cd /Users/danluk/repos/wayfinder && bun run typecheck && bun run lint && bun run test && bun run build
```

Expected: All pass.

- [ ] **Step 3: Commit**

```bash
cd /Users/danluk/repos/wayfinder && git add src/components/plans/PlansList.tsx && git commit -m "$(cat <<'EOF'
a11y(M7): fix nested interactive plan card (WCAG 4.1.2)

Converts the card div-as-button + nested quick-copy button (nested interactives)
to a wrapper div containing a real <button> card body and a sibling <button>
quick-copy, absolutely positioned. Removes the now-unnecessary
event.currentTarget check. Preserves all visual output and behaviour.
EOF
)"
```

---

### Task 3: L6 — Remove local button-class constants in modals

**Files:**
- Modify: `src/components/VersionModal.tsx` (lines 21–25)
- Modify: `src/components/plans/CollectionModal.tsx` (lines 29–33)

Both files define `primaryButtonClass` / `secondaryButtonClass` with hand-rolled styles that diverge from `.yv-button-primary` / `.yv-button-secondary`. Delete them and use the canonical class names directly on each `<button>`.

- [ ] **Step 1: Fix `VersionModal.tsx`**

Remove lines 21–25:
```tsx
const primaryButtonClass =
  'inline-flex items-center justify-center rounded-[var(--yv-radius-standard)] border-none bg-ink px-4 py-2 text-sm font-normal text-off-white shadow-[var(--yv-inset-button)] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50';

const secondaryButtonClass =
  'inline-flex items-center justify-center rounded-[var(--yv-radius-standard)] border border-[rgba(18,18,18,0.4)] bg-transparent px-4 py-2 text-sm font-normal text-charcoal transition hover:opacity-85';
```

Then do a global replace in the file: anywhere `className={primaryButtonClass}` appears, replace with `className="yv-button-primary"`; anywhere `className={secondaryButtonClass}` appears, replace with `className="yv-button-secondary"`. Also replace `className={`${primaryButtonClass} ...`}` patterns by inlining the extra classes alongside `yv-button-primary`.

Search the file for all uses:
```bash
grep -n "primaryButtonClass\|secondaryButtonClass" /Users/danluk/repos/wayfinder/src/components/VersionModal.tsx
```

- [ ] **Step 2: Fix `CollectionModal.tsx`**

Remove lines 29–33 (same constants as above). Apply the same replacement for all usages in the file:
```bash
grep -n "primaryButtonClass\|secondaryButtonClass" /Users/danluk/repos/wayfinder/src/components/plans/CollectionModal.tsx
```

Note: `CollectionModal.tsx` also has a `toggleButtonClass` function — that is a different concern (collection input mode toggle, NOT a primary/secondary button) — leave it alone.

- [ ] **Step 3: Run full gate**

```bash
cd /Users/danluk/repos/wayfinder && bun run typecheck && bun run lint && bun run test && bun run build
```

Expected: All pass.

- [ ] **Step 4: Commit**

```bash
cd /Users/danluk/repos/wayfinder && git add src/components/VersionModal.tsx src/components/plans/CollectionModal.tsx && git commit -m "$(cat <<'EOF'
fix(L6): replace local modal button constants with canonical yv-button-* classes

Removes primaryButtonClass / secondaryButtonClass from VersionModal and
CollectionModal which drifted from the design system (wrong text size, hover,
missing focus-visible). Uses yv-button-primary / yv-button-secondary directly.
EOF
)"
```

---

### Task 4: L13 — Normalize compact ghost button padding

**Files:**
- Modify: `src/components/pages/AudioBiblePageClient.tsx` (lines ~367, ~426)
- Modify: `src/components/BrazeLiquidBuilder.tsx` (line ~336)

The pattern `yv-button-ghost px-3 py-1.5 text-xs` and `yv-button-ghost px-3 py-2 text-xs` (without `!`) loses to the unlayered base `.yv-button-ghost { padding: 8px 16px }`. The convention used in `PlansList.tsx:385,413` and `DeeplinkModal.tsx:8` is `!px-3 !py-2 text-xs` (with `!` to override). Standardize these three occurrences.

- [ ] **Step 1: Fix `AudioBiblePageClient.tsx`**

Line ~367:
```tsx
{/* BEFORE */}
className="yv-button-ghost px-3 py-2 text-xs"
{/* AFTER */}
className="yv-button-ghost !px-3 !py-2 text-xs"
```

Line ~426:
```tsx
{/* BEFORE */}
className="yv-button-ghost px-3 py-1.5 text-xs whitespace-nowrap"
{/* AFTER */}
className="yv-button-ghost !px-3 !py-2 text-xs whitespace-nowrap"
```

- [ ] **Step 2: Fix `BrazeLiquidBuilder.tsx`**

Line ~336:
```tsx
{/* BEFORE */}
className="yv-button-ghost text-xs px-3 py-2"
{/* AFTER */}
className="yv-button-ghost !px-3 !py-2 text-xs"
```

- [ ] **Step 3: Run full gate**

```bash
cd /Users/danluk/repos/wayfinder && bun run typecheck && bun run lint && bun run test && bun run build
```

Expected: All pass.

- [ ] **Step 4: Commit**

```bash
cd /Users/danluk/repos/wayfinder && git add src/components/pages/AudioBiblePageClient.tsx src/components/BrazeLiquidBuilder.tsx && git commit -m "$(cat <<'EOF'
fix(L13): normalize compact ghost button padding to !px-3 !py-2 convention

Without ! the Tailwind utility is overridden by the unlayered yv-button-ghost
base rule (padding:8px 16px). Aligns with the existing !px-3 !py-2 pattern
used in PlansList, DeeplinkModal, and HomePageClient.
EOF
)"
```

---

### Task 5: L7 — Localize InfoTooltip aria-label + enlarge hit target

**Files:**
- Modify: `src/components/InfoTooltip.tsx`
- Modify: `messages/en.json`
- Modify: `messages/ar.json`
- Modify: `messages/de.json`
- Modify: `messages/es.json`
- Modify: `messages/fr.json`
- Modify: `messages/pt-BR.json`
- Modify: `messages/af.json`

**Interfaces:**
- `InfoTooltipProps` gains an optional `ariaLabel?: string` prop. If supplied it is used directly; otherwise the component reads `common.moreInfo` from the catalog via `useTranslations`. No callers need to be changed because the default will cover all existing usages.

- [ ] **Step 1: Add `common.moreInfo` key to all 7 catalogs**

`messages/en.json` — add `"moreInfo": "More information"` to the `"common"` object:
```json
"common": {
  "language": "Language",
  "copy": "Copy",
  "copied": "Copied",
  "cancel": "Cancel",
  "save": "Save",
  "loading": "Loading",
  "moreInfo": "More information"
}
```

`messages/ar.json`:
```json
"common": {
  "language": "اللغة",
  "copy": "نسخ",
  "copied": "تم النسخ",
  "cancel": "إلغاء",
  "save": "حفظ",
  "loading": "جارٍ التحميل",
  "moreInfo": "مزيد من المعلومات"
}
```

`messages/de.json`:
```json
"common": {
  "language": "Sprache",
  "copy": "Kopieren",
  "copied": "Kopiert",
  "cancel": "Abbrechen",
  "save": "Speichern",
  "loading": "Laden",
  "moreInfo": "Weitere Informationen"
}
```

`messages/es.json`:
```json
"common": {
  "language": "Idioma",
  "copy": "Copiar",
  "copied": "Copiado",
  "cancel": "Cancelar",
  "save": "Guardar",
  "loading": "Cargando",
  "moreInfo": "Más información"
}
```

`messages/fr.json`:
```json
"common": {
  "language": "Langue",
  "copy": "Copier",
  "copied": "Copié",
  "cancel": "Annuler",
  "save": "Enregistrer",
  "loading": "Chargement",
  "moreInfo": "Plus d'informations"
}
```

`messages/pt-BR.json`:
```json
"common": {
  "language": "Idioma",
  "copy": "Copiar",
  "copied": "Copiado",
  "cancel": "Cancelar",
  "save": "Salvar",
  "loading": "Carregando",
  "moreInfo": "Mais informações"
}
```

`messages/af.json`:
```json
"common": {
  "language": "Taal",
  "copy": "Kopieer",
  "copied": "Gekopieer",
  "cancel": "Kanselleer",
  "save": "Stoor",
  "loading": "Laai tans",
  "moreInfo": "Meer inligting"
}
```

- [ ] **Step 2: Verify parity test still passes after catalog edits**

```bash
cd /Users/danluk/repos/wayfinder && bun test messages/messages.test.ts
```

Expected: PASS.

- [ ] **Step 3: Update `InfoTooltip.tsx`**

```tsx
'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

interface InfoTooltipProps {
  content: string;
  ariaLabel?: string;
}

export function InfoTooltip({ content, ariaLabel }: InfoTooltipProps) {
  const tCommon = useTranslations('common');
  const [open, setOpen] = useState(false);
  const id = useId();
  const containerRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    function onPointer(e: PointerEvent) {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  return (
    <span ref={containerRef} className="relative inline-flex items-center">
      <button
        type="button"
        aria-label={ariaLabel ?? tCommon('moreInfo')}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border bg-cream text-[9px] font-bold leading-none text-muted transition hover:border-charcoal/30 hover:bg-[rgba(18,18,18,0.06)] hover:text-charcoal"
      >
        i
      </button>
      {open && (
        <div
          id={id}
          role="tooltip"
          className="yv-scale-in absolute bottom-full end-0 z-50 mb-2 w-72 origin-bottom-right rounded-[var(--yv-radius-standard)] border border-border bg-white p-4 text-sm leading-6 text-charcoal shadow-[0_4px_24px_rgba(18,18,18,0.10)]"
        >
          <span className="absolute -bottom-[5px] end-3 h-[10px] w-[10px] rotate-45 border-b border-e border-border bg-white" />
          {content}
        </div>
      )}
    </span>
  );
}
```

Key changes: `h-6 w-6` (24×24px ≥ WCAG 2.5.8 minimum), `aria-label={ariaLabel ?? tCommon('moreInfo')}` (localized default), adds `useTranslations('common')`.

- [ ] **Step 4: Run full gate**

```bash
cd /Users/danluk/repos/wayfinder && bun run typecheck && bun run lint && bun run test && bun run build
```

Expected: All pass.

- [ ] **Step 5: Commit**

```bash
cd /Users/danluk/repos/wayfinder && git add src/components/InfoTooltip.tsx messages/en.json messages/ar.json messages/de.json messages/es.json messages/fr.json messages/pt-BR.json messages/af.json && git commit -m "$(cat <<'EOF'
a11y(L7): localize InfoTooltip aria-label + enlarge hit target to 24px

Replaces hardcoded English 'More information' with common.moreInfo from all
7 catalogs. Enlarges button from h-4 w-4 (16px) to h-6 w-6 (24px) meeting
WCAG 2.5.8 minimum. Accepts optional ariaLabel prop for override.
EOF
)"
```

---

### Task 6: L8 — Add `aria-pressed` + `role="group"` to sort buttons

**Files:**
- Modify: `src/components/plans/PlanSortControls.tsx`
- Modify: `messages/en.json`
- Modify: `messages/ar.json`
- Modify: `messages/de.json`
- Modify: `messages/es.json`
- Modify: `messages/fr.json`
- Modify: `messages/pt-BR.json`
- Modify: `messages/af.json`

**Interfaces:**
- The component signature is unchanged.
- Produces: sort buttons expose `aria-pressed`, and the group has `role="group"` with `aria-label` from `plans.sort.groupAriaLabel`.

- [ ] **Step 1: Add `sort.groupAriaLabel` key to all 7 catalogs**

`messages/en.json` — add to `plans.sort`:
```json
"sort": {
  "label": "Sort by:",
  "rating": "Rating",
  "planLength": "Plan Length",
  "titleAz": "Title A-Z",
  "toggleAriaLabel": "Toggle sort direction",
  "ascending": "Ascending",
  "descending": "Descending",
  "groupAriaLabel": "Sort options"
}
```

`messages/ar.json`:
```json
"sort": {
  ...existing keys...,
  "groupAriaLabel": "خيارات الترتيب"
}
```

`messages/de.json`:
```json
"sort": {
  ...existing keys...,
  "groupAriaLabel": "Sortieroptionen"
}
```

`messages/es.json`:
```json
"sort": {
  ...existing keys...,
  "groupAriaLabel": "Opciones de ordenación"
}
```

`messages/fr.json`:
```json
"sort": {
  ...existing keys...,
  "groupAriaLabel": "Options de tri"
}
```

`messages/pt-BR.json`:
```json
"sort": {
  ...existing keys...,
  "groupAriaLabel": "Opções de ordenação"
}
```

`messages/af.json`:
```json
"sort": {
  ...existing keys...,
  "groupAriaLabel": "Sorteeropsies"
}
```

- [ ] **Step 2: Update `PlanSortControls.tsx`**

Wrap the three sort-field buttons in a `<div role="group" aria-label={t('sort.groupAriaLabel')}>` and add `aria-pressed` to each:

```tsx
<div role="group" aria-label={t('sort.groupAriaLabel')} className="flex gap-1">
  <button
    type="button"
    className={`${buttonBaseClass} ${sortField === 'rating' ? activeButtonClass : inactiveButtonClass}`}
    onClick={() => onSortFieldChange('rating')}
    aria-pressed={sortField === 'rating'}
  >
    {t('sort.rating')}
  </button>
  <button
    type="button"
    className={`${buttonBaseClass} ${sortField === 'days' ? activeButtonClass : inactiveButtonClass}`}
    onClick={() => onSortFieldChange('days')}
    aria-pressed={sortField === 'days'}
  >
    {t('sort.planLength')}
  </button>
  <button
    type="button"
    className={`${buttonBaseClass} ${sortField === 'title' ? activeButtonClass : inactiveButtonClass}`}
    onClick={() => onSortFieldChange('title')}
    aria-pressed={sortField === 'title'}
  >
    {t('sort.titleAz')}
  </button>
</div>
```

- [ ] **Step 3: Run full gate**

```bash
cd /Users/danluk/repos/wayfinder && bun run typecheck && bun run lint && bun run test && bun run build
```

Expected: All pass.

- [ ] **Step 4: Commit**

```bash
cd /Users/danluk/repos/wayfinder && git add src/components/plans/PlanSortControls.tsx messages/en.json messages/ar.json messages/de.json messages/es.json messages/fr.json messages/pt-BR.json messages/af.json && git commit -m "$(cat <<'EOF'
a11y(L8): add aria-pressed + role=group to sort buttons (WCAG 4.1.2)

Sort field buttons now expose aria-pressed matching the active sortField.
Group wrapped in role=group with localized aria-label (plans.sort.groupAriaLabel,
all 7 catalogs). Mirrors the ResultsViewSwitch pattern.
EOF
)"
```

---

### Task 7: L5 — Replace hardcoded status colors with semantic tokens

**Files:**
- Modify: `src/app/globals.css`
- Modify: `src/components/plans/PlansList.tsx`
- Modify: `src/components/plans/PlanDetailsModal.tsx`
- Modify: `src/components/plans/DeeplinkModal.tsx`
- Modify: `src/components/prayer/PrayerYamlImporter.tsx`
- Modify: `src/components/pages/PrayerBuilderPageClient.tsx`
- Modify: `src/components/pages/HomePageClient.tsx`
- Modify: `src/components/pages/CustomQrPageClient.tsx`
- Modify: `src/components/inventory/DeeplinkEntryRow.tsx`

**Color legend (verified from globals.css `@theme`):**
- Amber/warning badge text `#975C11` → `text-[--color-amber-30]` (to be added)
- Amber/warning badge bg `#FEF5EB` → `bg-[--color-amber-10]` (to be added)
- Blue badge text `#29537A` → `text-[--color-blue-30]` — `--color-blue-30: #3d79c2` exists but is close; since PlansList uses `#29537A` which matches `.yv-banner-info { color: #29537a }`, use existing `text-[--color-blue-30]` (it's the closest existing token; accept it)
- Blue badge bg `#E7F2FD` → `bg-[--color-blue-10]` (already `--color-blue-10: #e7f2fd` in `@theme`)
- Error/danger text `#7A2629` → `text-[--color-orange-40]` (already `--color-orange-40: #7a2629`)
- Success text `#346148` → `text-[--color-green-30]` (already `--color-green-30: #57a16c`) — NOTE: `#346148` ≠ `#57a16c`. Check globals.css. The `.yv-banner-success { color: #346148 }` uses this exact value. Need a `--color-green-40` token for dark text.
- `text-green-600` (Tailwind) → keep as-is (it's an SVG icon check mark, Tailwind's green-600 = `#16a34a` which is distinct from our system)
- Purple badge (DeeplinkEntryRow) → `bg-[--color-purple-10] text-[--color-purple-30] ring-1 ring-[--color-purple-30]/30` (already `--color-purple-10: #f2eef3`, `--color-purple-30: #79518a`)
- `bg-green-50 border-green-200 text-green-700` (CustomQrPageClient chip) → `bg-[--color-green-10] border-[--color-green-30]/30 text-[--color-green-30]`

**New tokens needed in `globals.css @theme`:**
- `--color-amber-10: #FEF5EB` (light amber background)
- `--color-amber-30: #975C11` (amber text — light mode)
- `--color-green-40: #346148` (dark green text used in success states)

**New tokens needed in `globals.css .dark`:**
- `--color-amber-10: #3d2800` (dark amber bg)
- `--color-amber-30: #e8b15a` (light amber text on dark)
- `--color-green-40: #6ec98a` (light green text on dark)

- [ ] **Step 1: Add amber + green-40 tokens to `globals.css`**

In the `@theme {}` block (after `--color-purple-30`), add:
```css
  --color-amber-10: #FEF5EB;
  --color-amber-30: #975C11;
  --color-green-40: #346148;
```

In the `.dark {}` block (after the existing color overrides), add:
```css
  --color-amber-10: #3d2800;
  --color-amber-30: #e8b15a;
  --color-green-40: #6ec98a;
```

Also add a `.yv-banner-warning` class after `.yv-banner-error` in the banner section:
```css
.yv-banner-warning {
  border: 1px solid rgba(151, 92, 17, 0.18);
  background: rgba(254, 245, 235, 0.96);
  color: #975C11;
}
.dark .yv-banner-warning {
  border: 1px solid rgba(232, 177, 90, 0.18);
  background: rgba(61, 40, 0, 0.96);
  color: #e8b15a;
}
```

- [ ] **Step 2: Replace hardcoded colors in `PlansList.tsx`**

Line ~344:
```tsx
{/* BEFORE */}
<span className="rounded-full bg-[#FEF5EB] px-2.5 py-1 text-xs font-semibold text-[#975C11]">
{/* AFTER */}
<span className="rounded-full bg-[--color-amber-10] px-2.5 py-1 text-xs font-semibold text-[--color-amber-30]">
```

Line ~347:
```tsx
{/* BEFORE */}
<span className="rounded-full bg-[#E7F2FD] px-2.5 py-1 text-xs font-semibold text-[#29537A]">
{/* AFTER */}
<span className="rounded-full bg-[--color-blue-10] px-2.5 py-1 text-xs font-semibold text-[--color-blue-30]">
```

- [ ] **Step 3: Replace hardcoded colors in `PlanDetailsModal.tsx`**

Line ~140:
```tsx
{/* BEFORE */}
<span className="italic text-[#975C11]">
{/* AFTER */}
<span className="italic text-[--color-amber-30]">
```

Line ~152:
```tsx
{/* BEFORE */}
<span className="rounded-full bg-[#FEF5EB] px-2.5 py-1 text-sm font-semibold text-[#975C11]">
{/* AFTER */}
<span className="rounded-full bg-[--color-amber-10] px-2.5 py-1 text-sm font-semibold text-[--color-amber-30]">
```

- [ ] **Step 4: Replace hardcoded colors in `DeeplinkModal.tsx`**

Line ~169:
```tsx
{/* BEFORE */}
<p className="text-sm font-medium text-[#7A2629]">
{/* AFTER */}
<p className="text-sm font-medium text-[--color-orange-40]">
```

- [ ] **Step 5: Replace hardcoded colors in `PrayerYamlImporter.tsx`**

Line ~249 (error delete button text):
```tsx
{/* BEFORE */}
className="yv-button-ghost !px-3 !py-2 text-xs text-[#7A2629]"
{/* AFTER */}
className="yv-button-ghost !px-3 !py-2 text-xs text-[--color-orange-40]"
```

Line ~302 (beacon limit conditional):
```tsx
{/* BEFORE */}
prayer.exceedsBeaconLimit ? 'text-[#975C11]' : 'text-[#346148]'
{/* AFTER */}
prayer.exceedsBeaconLimit ? 'text-[--color-amber-30]' : 'text-[--color-green-40]'
```

Line ~324:
```tsx
{/* BEFORE */}
<p className="text-xs text-[#975C11]">
{/* AFTER */}
<p className="text-xs text-[--color-amber-30]">
```

- [ ] **Step 6: Replace hardcoded colors in `PrayerBuilderPageClient.tsx`**

Line ~416:
```tsx
{/* BEFORE */}
<p className="mt-1 text-xs font-medium text-[#975C11]">
{/* AFTER */}
<p className="mt-1 text-xs font-medium text-[--color-amber-30]">
```

Line ~420:
```tsx
{/* BEFORE */}
<p className="mt-1 text-xs font-medium text-[#346148]">
{/* AFTER */}
<p className="mt-1 text-xs font-medium text-[--color-green-40]">
```

Line ~467:
```tsx
{/* BEFORE */}
<span className="text-xs font-medium text-[#346148]">
{/* AFTER */}
<span className="text-xs font-medium text-[--color-green-40]">
```

Line ~505:
```tsx
{/* BEFORE */}
<p className="text-xs font-medium text-[#7A2629]">
{/* AFTER */}
<p className="text-xs font-medium text-[--color-orange-40]">
```

- [ ] **Step 7: Replace hardcoded colors in `HomePageClient.tsx`**

Line ~605:
```tsx
{/* BEFORE */}
<p className="mt-2 text-xs font-medium text-[#346148]">
{/* AFTER */}
<p className="mt-2 text-xs font-medium text-[--color-green-40]">
```

Line ~610:
```tsx
{/* BEFORE */}
<p className="mt-3 text-sm font-medium text-[#7A2629]">
{/* AFTER */}
<p className="mt-3 text-sm font-medium text-[--color-orange-40]">
```

- [ ] **Step 8: Replace hardcoded colors in `CustomQrPageClient.tsx`**

Line ~227 (chip with green when URL present):
```tsx
{/* BEFORE */}
className={`yv-chip mt-1 ${branchUrl ? 'border-green-200 bg-green-50 text-green-700' : ''}`}
{/* AFTER */}
className={`yv-chip mt-1 ${branchUrl ? 'border-[--color-green-30]/30 bg-[--color-green-10] text-[--color-green-30]' : ''}`}
```

Line ~334:
```tsx
{/* BEFORE */}
<p className="mt-3 text-sm font-medium text-[#7A2629]">
{/* AFTER */}
<p className="mt-3 text-sm font-medium text-[--color-orange-40]">
```

- [ ] **Step 9: Replace hardcoded colors in `DeeplinkEntryRow.tsx`**

Line ~75 (purple badge):
```tsx
{/* BEFORE */}
<span className="rounded-full bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-600 ring-1 ring-purple-200">
{/* AFTER */}
<span className="rounded-full bg-[--color-purple-10] px-2 py-0.5 text-[10px] font-semibold text-[--color-purple-30] ring-1 ring-[--color-purple-30]/30">
```

- [ ] **Step 10: Run full gate**

```bash
cd /Users/danluk/repos/wayfinder && bun run typecheck && bun run lint && bun run test && bun run build
```

Expected: All pass.

- [ ] **Step 11: Commit**

```bash
cd /Users/danluk/repos/wayfinder && git add src/app/globals.css src/components/plans/PlansList.tsx src/components/plans/PlanDetailsModal.tsx src/components/plans/DeeplinkModal.tsx src/components/prayer/PrayerYamlImporter.tsx src/components/pages/PrayerBuilderPageClient.tsx src/components/pages/HomePageClient.tsx src/components/pages/CustomQrPageClient.tsx src/components/inventory/DeeplinkEntryRow.tsx && git commit -m "$(cat <<'EOF'
fix(L5): replace hardcoded status hex colors with semantic design tokens

Introduces --color-amber-10/30 and --color-green-40 tokens with dark-mode
overrides, plus .yv-banner-warning class. Replaces all inline text-[#...]/
bg-[#...]/purple-* status colors across 8 components with canonical token
references that respond to dark mode.
EOF
)"
```

---

### Task 8: L14 — Fix nav breakpoint mismatch (desktop account control)

**Files:**
- Modify: `src/components/Navigation.tsx`

The desktop account-control wrapper uses `hidden ... min-[980px]:flex` (line 157) — that is already correct. However, the hamburger is `min-[980px]:hidden` (line 206). The issue is if there's a `md:flex` somewhere. Check: searching the actual file confirms both desktop controls and hamburger use `min-[980px]` consistently, so the fix only needs to verify / ensure the breakpoints are aligned. Re-read the spec: "The desktop account control shows at `md:flex` (≥768px) but the hamburger/drawer switch at 980px". Current code shows `hidden items-center gap-2 min-[980px]:flex` on line 157 — meaning it's ALREADY at 980px. The sub-nav section uses `min-[980px]:block` on line 222. 

Check if there's any stale `md:flex` or `md:hidden` in Navigation.tsx that could cause the overlap described in the spec.

- [ ] **Step 1: Audit Navigation.tsx for mixed breakpoints**

```bash
grep -n "md:\|sm:\|lg:\|xl:" /Users/danluk/repos/wayfinder/src/components/Navigation.tsx
```

Review the output. Replace any `md:flex`/`md:hidden` breakpoints on the desktop controls or hamburger with `min-[980px]:flex`/`min-[980px]:hidden` so both thresholds are identical.

Note: `sm:` on the sub-nav label (line 224 `hidden ... sm:block`) is intentional (text label, not an interactive control) — leave it.

- [ ] **Step 2: If mixed breakpoints found, apply fix**

If there's a class like `hidden md:flex` on the account control block, replace:
```tsx
{/* BEFORE */}
<div className="hidden md:flex items-center gap-2">
{/* AFTER */}
<div className="hidden items-center gap-2 min-[980px]:flex">
```

If the hamburger has `md:hidden`, replace:
```tsx
{/* BEFORE */}
className="... md:hidden"
{/* AFTER */}
className="... min-[980px]:hidden"
```

(Current code appears to already use 980px; if the audit confirms no `md:` on these elements, this task is a no-op but still records the verification.)

- [ ] **Step 3: Run full gate**

```bash
cd /Users/danluk/repos/wayfinder && bun run typecheck && bun run lint && bun run test && bun run build
```

Expected: All pass.

- [ ] **Step 4: Commit (if any change was made)**

```bash
cd /Users/danluk/repos/wayfinder && git add src/components/Navigation.tsx && git commit -m "$(cat <<'EOF'
fix(L14): align nav breakpoints to min-[980px] on desktop controls + hamburger

Prevents 768-979px viewport showing both the desktop account control and the
mobile hamburger simultaneously. All nav responsive thresholds now consistently
use min-[980px] so exactly one nav mode shows per viewport width.
EOF
)"
```

If the audit found no `md:` on these elements (no change needed), skip the commit and note in the report that the breakpoint was already correct.

---

### Task 9: Write final report

**Files:**
- Create: `/Users/danluk/repos/wayfinder/.superpowers/sdd/fix-a11y-report.md`

- [ ] **Step 1: Run final full gate to confirm all gates are green**

```bash
cd /Users/danluk/repos/wayfinder && bun run typecheck && bun run lint && bun run test && bun run build
```

Expected: All pass.

- [ ] **Step 2: Write report**

```bash
mkdir -p /Users/danluk/repos/wayfinder/.superpowers/sdd
```

Write `/Users/danluk/repos/wayfinder/.superpowers/sdd/fix-a11y-report.md` with:
- Status: complete
- Commit hashes (use `git log --oneline -8`)
- One-line gate summary
- Any concerns (e.g., if L14 Navigation.tsx was already correct)

- [ ] **Step 3: Verify report file exists**

```bash
cat /Users/danluk/repos/wayfinder/.superpowers/sdd/fix-a11y-report.md
```
