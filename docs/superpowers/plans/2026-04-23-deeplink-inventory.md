# Deeplink Inventory Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a `/inventory` page listing all 74 YouVersion deeplinks as searchable, categorized, buildable reference cards.

**Architecture:** Static TypeScript data file drives a two-column client-side page — left accordion list with search, right builder panel. A `resolveInventoryUrl` utility handles template substitution and optional-param appending. Branch link and QR generation reuse existing utilities from `HomePageClient`.

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind CSS 4, TypeScript, `url-builder.ts` utilities, `useUsfmBuilder` hook, `UsfmPassageBuilder` component, `createBranchLink`, `generateQrSvg`.

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `src/lib/data/deeplink-inventory-data.ts` | Create | Types + all 74 `DeeplinkEntry` objects |
| `src/lib/utils/inventory.ts` | Create | `resolveInventoryUrl` + `filterDeeplinks` |
| `src/lib/utils/inventory.test.ts` | Create | Unit tests for both utilities |
| `src/components/inventory/DeeplinkEntryRow.tsx` | Create | Single row inside a category accordion |
| `src/components/inventory/DeeplinkBuilderPanel.tsx` | Create | Right-column builder (params, URL preview, Branch, QR) |
| `src/components/pages/InventoryPageClient.tsx` | Create | Search state + accordion layout + entry selection |
| `src/app/(authenticated)/inventory/page.tsx` | Create | Thin server page |
| `src/components/Navigation.tsx` | Modify | Add Inventory nav item |

---

## Task 1: Types + Utility Functions + Tests

**Files:**
- Create: `src/lib/data/deeplink-inventory-data.ts` (types and empty inventory array — entries added in Task 2)
- Create: `src/lib/utils/inventory.ts`
- Create: `src/lib/utils/inventory.test.ts`

- [ ] **Step 1: Write failing tests**

`src/lib/utils/inventory.test.ts`:
```typescript
import { describe, expect, test } from 'bun:test';
import { resolveInventoryUrl, filterDeeplinks } from './inventory';
import type { DeeplinkEntry } from '@/lib/data/deeplink-inventory-data';

const ENTRY_NO_PARAMS: DeeplinkEntry = {
  id: 'test-no-params',
  category: 'Test',
  label: 'Prayer View',
  description: 'Opens prayer view',
  urlTemplate: 'https://www.bible.com/prayer',
  scheme: 'HTTP(S)',
  sources: ['Push'],
  requiredParams: [],
  optionalParams: [],
  priority: 'High',
  verification: 'Not Verified',
};

const ENTRY_REQUIRED: DeeplinkEntry = {
  id: 'test-required',
  category: 'Test',
  label: 'Specific Plan',
  description: 'Opens a reading plan',
  urlTemplate: 'https://www.bible.com/reading-plans/{PLAN_ID}',
  scheme: 'HTTP(S)',
  sources: ['Push'],
  requiredParams: [{ key: 'PLAN_ID', label: 'Plan ID', type: 'text', required: true }],
  optionalParams: [],
  priority: 'High',
  verification: 'Not Verified',
};

const ENTRY_OPTIONAL: DeeplinkEntry = {
  id: 'test-optional',
  category: 'Test',
  label: 'Bible Search',
  description: 'Search the Bible',
  urlTemplate: 'https://www.bible.com/search/bible',
  scheme: 'HTTP(S)',
  sources: ['Push'],
  requiredParams: [],
  optionalParams: [{ key: 'query', label: 'Search Query', type: 'text', required: false }],
  priority: 'Medium',
  verification: 'Not Verified',
};

const ENTRY_CHANNEL: DeeplinkEntry = {
  id: 'test-channel',
  category: 'Test',
  label: 'Audio Bible',
  description: 'Audio Bible',
  urlTemplate: 'https://www.bible.com/bible/{version_id}/{USFM}?audio=true',
  channelVariants: {
    push: 'https://www.bible.com/bible/{version_id}/{USFM}?audio=true',
    'in-app': 'https://www.bible.com/bible/{version_id}/{USFM}?audio=true',
    email: 'https://www.bible.com/bible/{version_id}/{USFM}?audio=true&suppress_branch_meta=true',
  },
  scheme: 'HTTP(S)',
  sources: ['Push', 'In-App', 'Email'],
  requiredParams: [{ key: 'version_id', label: 'Version', type: 'text', required: true }],
  optionalParams: [],
  priority: 'High',
  verification: 'Not Verified',
};

const SEARCH_ENTRIES: DeeplinkEntry[] = [
  { ...ENTRY_NO_PARAMS, label: 'Prayer', category: 'Prayer' },
  { ...ENTRY_REQUIRED, label: 'Reading Plan', category: 'Reading Plans' },
];

describe('resolveInventoryUrl', () => {
  test('returns template unchanged when no params', () => {
    expect(resolveInventoryUrl(ENTRY_NO_PARAMS, {}, 'push')).toBe(
      'https://www.bible.com/prayer',
    );
  });

  test('substitutes required param in path', () => {
    expect(resolveInventoryUrl(ENTRY_REQUIRED, { PLAN_ID: '12345' }, 'push')).toBe(
      'https://www.bible.com/reading-plans/12345',
    );
  });

  test('leaves {KEY} literal when required param is empty', () => {
    expect(resolveInventoryUrl(ENTRY_REQUIRED, { PLAN_ID: '' }, 'push')).toBe(
      'https://www.bible.com/reading-plans/{PLAN_ID}',
    );
  });

  test('appends non-empty optional param as query string', () => {
    expect(resolveInventoryUrl(ENTRY_OPTIONAL, { query: 'grace' }, 'push')).toBe(
      'https://www.bible.com/search/bible?query=grace',
    );
  });

  test('omits empty optional param from URL', () => {
    expect(resolveInventoryUrl(ENTRY_OPTIONAL, { query: '' }, 'push')).toBe(
      'https://www.bible.com/search/bible',
    );
  });

  test('uses channel variant when channel has a variant', () => {
    expect(
      resolveInventoryUrl(ENTRY_CHANNEL, { version_id: '1', USFM: 'JHN.3.16' }, 'email'),
    ).toBe(
      'https://www.bible.com/bible/1/JHN.3.16?audio=true&suppress_branch_meta=true',
    );
  });

  test('uses base urlTemplate when channel has no variant defined', () => {
    expect(
      resolveInventoryUrl(ENTRY_CHANNEL, { version_id: '1', USFM: 'JHN.3.16' }, 'push'),
    ).toBe('https://www.bible.com/bible/1/JHN.3.16?audio=true');
  });
});

describe('filterDeeplinks', () => {
  test('returns all entries for empty query', () => {
    expect(filterDeeplinks(SEARCH_ENTRIES, '')).toEqual(SEARCH_ENTRIES);
  });

  test('matches on label case-insensitively', () => {
    expect(filterDeeplinks(SEARCH_ENTRIES, 'prayer')).toHaveLength(1);
    expect(filterDeeplinks(SEARCH_ENTRIES, 'PRAYER')).toHaveLength(1);
  });

  test('matches on category', () => {
    expect(filterDeeplinks(SEARCH_ENTRIES, 'reading plans')).toHaveLength(1);
  });

  test('returns empty array when no match', () => {
    expect(filterDeeplinks(SEARCH_ENTRIES, 'xyzzy')).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Run tests — expect FAIL (module not found)**
```bash
bun test src/lib/utils/inventory.test.ts
```
Expected: FAIL — cannot find module

- [ ] **Step 3: Create the types-only data file**

`src/lib/data/deeplink-inventory-data.ts`:
```typescript
export type ParamType = 'text' | 'usfm' | 'numeric' | 'select';
export type Priority = 'High' | 'Medium' | 'Low';
export type VerificationStatus = 'Working' | 'Not Verified' | 'Broken';
export type Channel = 'push' | 'in-app' | 'email';

export interface DeeplinkParam {
  key: string;
  label: string;
  type: ParamType;
  required: boolean;
  options?: { value: string; label: string }[];
  placeholder?: string;
  hint?: string;
}

export interface DeeplinkEntry {
  id: string;
  category: string;
  label: string;
  description: string;
  urlTemplate: string;
  scheme: 'HTTP(S)' | 'Other';
  sources: string[];
  requiredParams: DeeplinkParam[];
  optionalParams: DeeplinkParam[];
  channelVariants?: Partial<Record<Channel, string>>;
  priority: Priority;
  verification: VerificationStatus;
  /** Explicit string shown as ⚠️ tooltip. Not auto-derived from `verification`. */
  warning?: string;
  notes?: string;
  /** True for Braze transactional entries that cannot be hand-built. */
  isReferenceOnly?: boolean;
}

export const DEEPLINK_CATEGORIES: string[] = [
  'Scripture',
  'Reading Plans',
  'Prayer',
  'Stories & Guided Scripture',
  'Giving',
  'Social & Community',
  'Content & Discovery',
  'Organizations & Churches',
  'Settings & Account',
  'BAFK',
  'BAL',
  'Transactional / Automation',
];

export const DEEPLINK_INVENTORY: DeeplinkEntry[] = [];
```

- [ ] **Step 4: Create the inventory utility**

`src/lib/utils/inventory.ts`:
```typescript
import { appendQueryAny } from '@/lib/utils/url-builder';
import type { Channel, DeeplinkEntry } from '@/lib/data/deeplink-inventory-data';

/**
 * Resolve a DeeplinkEntry URL template to a concrete URL.
 *
 * - Required param path substitution: leaves {KEY} literal when value is empty.
 * - Optional params: appended as query string only when non-empty.
 * - Channel variant: prefers channelVariants[channel] over urlTemplate when present.
 */
export function resolveInventoryUrl(
  entry: DeeplinkEntry,
  values: Record<string, string>,
  channel: Channel,
): string {
  const template =
    (entry.channelVariants && entry.channelVariants[channel]) ?? entry.urlTemplate;

  // Substitute {KEY} placeholders; leave literal when value is empty
  const substituted = template.replace(/\{([^}]+)\}/g, (match, key) => {
    const val = values[key];
    return val && val.trim() !== '' ? encodeURIComponent(val) : match;
  });

  // Append non-empty optional params as query string
  const optionalQuery: Record<string, string> = {};
  for (const param of entry.optionalParams) {
    const val = values[param.key];
    if (val && val.trim() !== '') {
      optionalQuery[param.key] = val;
    }
  }

  return appendQueryAny(substituted, optionalQuery);
}

/**
 * Filter deeplink entries by search query.
 * Matches case-insensitively across label, description, and category.
 * Returns all entries when query is empty.
 */
export function filterDeeplinks(
  entries: DeeplinkEntry[],
  query: string,
): DeeplinkEntry[] {
  if (!query.trim()) return entries;
  const lower = query.toLowerCase();
  return entries.filter(
    (e) =>
      e.label.toLowerCase().includes(lower) ||
      e.description.toLowerCase().includes(lower) ||
      e.category.toLowerCase().includes(lower),
  );
}
```

- [ ] **Step 5: Run tests — expect PASS**
```bash
bun test src/lib/utils/inventory.test.ts
```
Expected: 11 tests pass

- [ ] **Step 6: Commit**
```bash
git add src/lib/data/deeplink-inventory-data.ts src/lib/utils/inventory.ts src/lib/utils/inventory.test.ts
git commit -m "feat(inventory): add types, resolveInventoryUrl, and filterDeeplinks with tests"
```

---

## Task 2: Complete Data File (all 74 entries)

**Files:**
- Modify: `src/lib/data/deeplink-inventory-data.ts` — replace empty `DEEPLINK_INVENTORY` array

- [ ] **Step 1: Replace `DEEPLINK_INVENTORY` with all 74 entries**

Find the line `export const DEEPLINK_INVENTORY: DeeplinkEntry[] = [];` and replace it with:

```typescript
export const DEEPLINK_INVENTORY: DeeplinkEntry[] = [
  // ─── Scripture (8) ──────────────────────────────────────────────────────────
  {
    id: 'scripture-bible-reader',
    category: 'Scripture',
    label: 'Bible Reader',
    description: 'Open a specific Bible passage in the reader.',
    urlTemplate: 'https://www.bible.com/bible/{version_id}/{USFM}',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [
      { key: 'USFM', label: 'Scripture Passage', type: 'usfm', required: true },
    ],
    optionalParams: [],
    priority: 'High',
    verification: 'Working',
    notes: 'USFM can be a single verse (JHN.1.1), range (JHN.1.1-5), or chapter (JHN.1).',
  },
  {
    id: 'audio-bible',
    category: 'Scripture',
    label: 'Audio Bible',
    description: 'Open the Bible reader with audio playback.',
    urlTemplate: 'https://www.bible.com/bible/{version_id}/{USFM}?audio=true',
    channelVariants: {
      push: 'https://www.bible.com/bible/{version_id}/{USFM}?audio=true',
      'in-app': 'https://www.bible.com/bible/{version_id}/{USFM}?audio=true',
      email: 'https://www.bible.com/bible/{version_id}/{USFM}?audio=true&suppress_branch_meta=true',
    },
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [
      { key: 'USFM', label: 'Scripture Passage', type: 'usfm', required: true },
    ],
    optionalParams: [],
    priority: 'High',
    verification: 'Not Verified',
    notes: 'Email variant requires suppress_branch_meta=true to prevent Branch metadata from overriding the passage.',
  },
  {
    id: 'bible-reader-no-position',
    category: 'Scripture',
    label: 'Bible Reader (Keep Position)',
    description: "Open the Bible reader at the user's last-read position without changing version.",
    urlTemplate: 'https://www.bible.com/bible/?suppress_branch_meta=true',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'High',
    verification: 'Not Verified',
    notes: 'suppress_branch_meta=true is always required. Currently broken on Bible.com web.',
  },
  {
    id: 'native-bible-reader',
    category: 'Scripture',
    label: 'Native Bible Reader (Push/In-App only)',
    description: "Open the native Bible reader at the user's last-read position using the youversion:// scheme.",
    urlTemplate: 'youversion://bible',
    scheme: 'Other',
    sources: ['Push', 'In-App'],
    requiredParams: [],
    optionalParams: [
      { key: 'reference', label: 'USFM Reference', type: 'text', required: false, placeholder: 'e.g. JHN.3.16', hint: "Opens reader to this passage without changing the user's version" },
      { key: 'sheet', label: 'Sheet', type: 'select', required: false, options: [{ value: 'verse-action-picker', label: 'Verse action picker' }] },
    ],
    priority: 'High',
    verification: 'Not Verified',
    warning: "If the user's version does not contain the passage, the app errors with no clear recovery path.",
    notes: "Risky with USFM reference — if the user's version lacks the passage the app errors.",
  },
  {
    id: 'bible-search',
    category: 'Scripture',
    label: 'Bible Search',
    description: 'Open Bible search, optionally pre-filled with a query.',
    urlTemplate: 'https://www.bible.com/search/bible',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [
      { key: 'query', label: 'Search Query', type: 'text', required: false, placeholder: 'e.g. grace' },
    ],
    priority: 'Medium',
    verification: 'Not Verified',
    notes: 'On Bible.com, omitting the query parameter causes a 404.',
  },
  {
    id: 'bible-versions',
    category: 'Scripture',
    label: 'Bible Versions',
    description: 'Open the Bible versions browser, optionally highlighting a specific version.',
    urlTemplate: 'https://www.bible.com/versions',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [
      { key: 'version_id', label: 'Version ID', type: 'numeric', required: false, placeholder: 'e.g. 3523' },
      { key: 'download', label: 'Show Download Prompt', type: 'select', required: false, options: [{ value: 'true', label: 'Yes' }] },
    ],
    priority: 'Medium',
    verification: 'Working',
    notes: 'download=true only works in-app; ignored on web.',
  },
  {
    id: 'bible-languages',
    category: 'Scripture',
    label: 'Bible Languages',
    description: 'Open the Bible language selector.',
    urlTemplate: 'https://www.bible.com/languages',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Medium',
    verification: 'Not Verified',
  },
  {
    id: 'bible-language-tag',
    category: 'Scripture',
    label: 'Bible Versions by Language',
    description: 'Open Bible versions filtered to a specific language.',
    urlTemplate: 'https://www.bible.com/languages/{LANGUAGE_TAG}',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [
      { key: 'LANGUAGE_TAG', label: 'Language Tag', type: 'text', required: true, placeholder: 'e.g. eng', hint: '3-letter code (different from the 2-letter codes used elsewhere)' },
    ],
    optionalParams: [],
    priority: 'Medium',
    verification: 'Not Verified',
    notes: 'Uses a 3-letter language code, unlike most other links that use 2-letter codes.',
  },

  // ─── Reading Plans (6) ───────────────────────────────────────────────────────
  {
    id: 'find-plans',
    category: 'Reading Plans',
    label: 'Find Plans',
    description: 'Open the reading plans discovery view.',
    urlTemplate: 'https://www.bible.com/reading-plans',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'High',
    verification: 'Not Verified',
  },
  {
    id: 'specific-plan',
    category: 'Reading Plans',
    label: 'Specific Reading Plan',
    description: 'Open a specific reading plan, optionally starting or saving it.',
    urlTemplate: 'https://www.bible.com/reading-plans/{PLAN_ID}',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [
      { key: 'PLAN_ID', label: 'Plan ID', type: 'numeric', required: true, placeholder: 'e.g. 60325' },
    ],
    optionalParams: [
      { key: 'subscribe', label: 'Start Plan', type: 'select', required: false, options: [{ value: 'true', label: 'Yes — initiate Start Plan flow' }] },
      { key: 'add_to_queue', label: 'Save Plan', type: 'select', required: false, options: [{ value: 'true', label: 'Yes — save plan for user' }] },
    ],
    priority: 'High',
    verification: 'Not Verified',
  },
  {
    id: 'plan-day',
    category: 'Reading Plans',
    label: 'Specific Plan Day',
    description: 'Open a specific day of a reading plan.',
    urlTemplate: 'https://www.bible.com/reading-plans/{PLAN_ID}/day/{DAY}',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [
      { key: 'PLAN_ID', label: 'Plan ID', type: 'numeric', required: true, placeholder: 'e.g. 60325' },
      { key: 'DAY', label: 'Day Number', type: 'numeric', required: true, placeholder: 'e.g. 1' },
    ],
    optionalParams: [],
    priority: 'High',
    verification: 'Not Verified',
  },
  {
    id: 'plan-collection',
    category: 'Reading Plans',
    label: 'Plan Collection',
    description: 'Open a specific reading plan collection.',
    urlTemplate: 'https://www.bible.com/reading-plans-collection/{COLLECTION_ID}',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [
      { key: 'COLLECTION_ID', label: 'Collection ID', type: 'numeric', required: true, placeholder: 'e.g. 123', hint: 'IDs are unique per language' },
    ],
    optionalParams: [],
    priority: 'High',
    verification: 'Not Verified',
    notes: 'Each Collection ID is unique per language.',
  },
  {
    id: 'saved-plans',
    category: 'Reading Plans',
    label: 'Saved Plans',
    description: "Open the user's saved plans.",
    urlTemplate: 'https://www.bible.com/saved_plans',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Low',
    verification: 'Not Verified',
    notes: 'Goes to Bible.com/app on desktop or without the app installed.',
  },
  {
    id: 'my-plans',
    category: 'Reading Plans',
    label: 'My Plans',
    description: "Open the user's active plans.",
    urlTemplate: 'https://www.bible.com/my-plans',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Low',
    verification: 'Not Verified',
    notes: 'Goes to Bible.com/app on desktop or without the app installed.',
  },

  // ─── Prayer (4) ─────────────────────────────────────────────────────────────
  {
    id: 'prayer-view',
    category: 'Prayer',
    label: 'Prayer View',
    description: 'Open the prayer section (More → Prayer).',
    urlTemplate: 'https://www.bible.com/prayer',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'High',
    verification: 'Not Verified',
  },
  {
    id: 'prayer-list',
    category: 'Prayer',
    label: 'Prayer List',
    description: "Open the user's prayer list.",
    urlTemplate: 'https://www.bible.com/prayers',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Medium',
    verification: 'Not Verified',
  },
  {
    id: 'prayer-add',
    category: 'Prayer',
    label: 'Add Prayer',
    description: 'Open the add-prayer screen, optionally pre-filled.',
    urlTemplate: 'https://www.bible.com/prayers/add',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [
      { key: 'title', label: 'Prayer Title', type: 'text', required: false, placeholder: 'e.g. For our community' },
      { key: 'description', label: 'Description', type: 'text', required: false },
      { key: 'usfm', label: 'Scripture Reference', type: 'text', required: false, placeholder: 'e.g. JHN.3.16' },
    ],
    priority: 'High',
    verification: 'Not Verified',
  },
  {
    id: 'guided-prayer',
    category: 'Prayer',
    label: 'Guided Prayer',
    description: "Open today's guided prayer (guide_id 1).",
    urlTemplate: 'https://www.bible.com/guides/{GUIDE_ID}',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [
      { key: 'GUIDE_ID', label: 'Guide ID', type: 'numeric', required: true, placeholder: '1', hint: 'Use 1 for Guided Prayer. No other guide IDs are currently in use.' },
    ],
    optionalParams: [
      { key: 'day_of_year', label: 'Day of Year', type: 'numeric', required: false, placeholder: 'e.g. 180', hint: "Show a specific day's guided prayer instead of today's" },
    ],
    priority: 'High',
    verification: 'Not Verified',
    notes: 'Only guide_id 1 (Guided Prayer) is currently in use.',
  },

  // ─── Stories & Guided Scripture (4) ─────────────────────────────────────────
  {
    id: 'guided-scripture',
    category: 'Stories & Guided Scripture',
    label: "Guided Scripture (Today's)",
    description: "Open today's guided scripture story.",
    urlTemplate: 'https://www.bible.com/stories',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [
      { key: 'cohort', label: 'Cohort', type: 'select', required: false, options: [{ value: 'kids', label: 'Kids Bible Experience' }], hint: 'Pass "kids" to show the Kids Bible Experience story' },
    ],
    priority: 'High',
    verification: 'Not Verified',
  },
  {
    id: 'guided-scripture-id',
    category: 'Stories & Guided Scripture',
    label: 'Specific Guided Scripture',
    description: 'Open a specific guided scripture story by ID.',
    urlTemplate: 'https://www.bible.com/stories/{STORY_ID}',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [
      { key: 'STORY_ID', label: 'Story ID', type: 'numeric', required: true, placeholder: 'e.g. 12345' },
    ],
    optionalParams: [],
    priority: 'Medium',
    verification: 'Not Verified',
  },
  {
    id: 'votd',
    category: 'Stories & Guided Scripture',
    label: 'Verse of the Day',
    description: 'Open the Verse of the Day view.',
    urlTemplate: 'https://www.bible.com/verse-of-the-day',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'High',
    verification: 'Broken',
    warning: 'Not working on Android. Bug: BA-7285 (VOTD push notification opens grey screen).',
  },
  {
    id: 'votd-image-share',
    category: 'Stories & Guided Scripture',
    label: 'Verse Image Share',
    description: 'Open the verse image share/save sheet for a specific verse image.',
    urlTemplate: 'https://www.bible.com/{LANGUAGE_TAG}/verse-of-the-day/{USFM}/{IMAGE_ID}',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [
      { key: 'LANGUAGE_TAG', label: 'Language Tag', type: 'text', required: true, placeholder: 'e.g. en' },
      { key: 'USFM', label: 'Scripture Reference', type: 'text', required: true, placeholder: 'e.g. JHN.3.16' },
      { key: 'IMAGE_ID', label: 'Image ID', type: 'numeric', required: true, placeholder: 'e.g. 42' },
    ],
    optionalParams: [],
    priority: 'High',
    verification: 'Not Verified',
  },

  // ─── Giving (5) ──────────────────────────────────────────────────────────────
  {
    id: 'giving',
    category: 'Giving',
    label: 'Giving',
    description: 'Open the giving view, optionally pre-filling fund, frequency, and amount.',
    urlTemplate: 'https://www.bible.com/give',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [
      { key: 'fund', label: 'Fund', type: 'select', required: false, options: [{ value: 'Bible Translation', label: 'Bible Translation' }, { value: 'YouVersion', label: 'YouVersion' }] },
      { key: 'frequency', label: 'Frequency', type: 'select', required: false, options: [{ value: 'onetime', label: 'One-time' }, { value: 'monthly', label: 'Monthly' }] },
      { key: 'amount', label: 'Amount', type: 'numeric', required: false, placeholder: 'e.g. 25' },
    ],
    priority: 'High',
    verification: 'Not Verified',
  },
  {
    id: 'giving-history',
    category: 'Giving',
    label: 'Giving History',
    description: 'Open giving history, optionally filtered by year.',
    urlTemplate: 'https://www.bible.com/give/history',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [
      { key: 'year', label: 'Year', type: 'numeric', required: false, placeholder: 'e.g. 2025', hint: 'year param works on iOS only; ignored on Android and web' },
    ],
    priority: 'Medium',
    verification: 'Not Verified',
    notes: '?year= works on iOS but not Android or web. Web shows history even when signed out with no feedback.',
  },
  {
    id: 'giving-scheduled',
    category: 'Giving',
    label: 'Scheduled Giving',
    description: 'Open the manage recurring giving view.',
    urlTemplate: 'https://www.bible.com/give/scheduled',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Medium',
    verification: 'Not Verified',
    notes: 'Shows no indication of signed-out state when visited unauthenticated.',
  },
  {
    id: 'giving-impact',
    category: 'Giving',
    label: 'Giving Impact',
    description: 'Open the Giving Impact page.',
    urlTemplate: 'https://www.bible.com/giving-impact',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Medium',
    verification: 'Not Verified',
  },
  {
    id: 'giving-donate',
    category: 'Giving',
    label: 'Giving — /donate (deprecated)',
    description: 'Legacy /donate path used in old blog posts.',
    urlTemplate: '/donate',
    scheme: 'HTTP(S)',
    sources: ['Blog'],
    requiredParams: [],
    optionalParams: [
      { key: 'fund', label: 'Fund', type: 'select', required: false, options: [{ value: 'Bible Translation', label: 'Bible Translation' }, { value: 'YouVersion', label: 'YouVersion' }] },
      { key: 'frequency', label: 'Frequency', type: 'select', required: false, options: [{ value: 'onetime', label: 'One-time' }, { value: 'monthly', label: 'Monthly' }] },
      { key: 'amount', label: 'Amount', type: 'numeric', required: false, placeholder: 'e.g. 25' },
    ],
    priority: 'Low',
    verification: 'Not Verified',
    notes: 'No longer used by Marketing. May still exist in old blog posts.',
  },

  // ─── Social & Community (5) ──────────────────────────────────────────────────
  {
    id: 'connections',
    category: 'Social & Community',
    label: 'Add Friends',
    description: 'Open the add friends / connections view.',
    urlTemplate: 'https://www.bible.com/connections',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'High',
    verification: 'Not Verified',
  },
  {
    id: 'community',
    category: 'Social & Community',
    label: 'Community',
    description: 'Open the community view.',
    urlTemplate: 'https://www.bible.com/community',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Low',
    verification: 'Not Verified',
  },
  {
    id: 'friends',
    category: 'Social & Community',
    label: 'Friends',
    description: 'Open the friends view.',
    urlTemplate: 'https://www.bible.com/friends',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Medium',
    verification: 'Not Verified',
  },
  {
    id: 'badges',
    category: 'Social & Community',
    label: 'Badges',
    description: 'Open the badges view.',
    urlTemplate: 'https://www.bible.com/badges',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Low',
    verification: 'Not Verified',
  },
  {
    id: 'share-app',
    category: 'Social & Community',
    label: 'Share App',
    description: 'Open the share YouVersion app view.',
    urlTemplate: 'https://www.bible.com/share_app',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'High',
    verification: 'Not Verified',
  },

  // ─── Content & Discovery (7) ────────────────────────────────────────────────
  {
    id: 'today',
    category: 'Content & Discovery',
    label: 'Today Feed / Open App',
    description: 'Open the Today feed (or app download page on web).',
    urlTemplate: 'https://www.bible.com/today',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'High',
    verification: 'Not Verified',
  },
  {
    id: 'discover',
    category: 'Content & Discovery',
    label: 'Discover',
    description: 'Open the Discover view.',
    urlTemplate: 'https://www.bible.com/discover',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'High',
    verification: 'Not Verified',
  },
  {
    id: 'blog-en',
    category: 'Content & Discovery',
    label: 'Blog (English)',
    description: 'Open the YouVersion English blog, optionally to a specific post.',
    urlTemplate: 'https://bible.com/blog',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [
      { key: 'p', label: 'Blog Post ID', type: 'numeric', required: false, placeholder: 'e.g. 12345' },
    ],
    priority: 'High',
    verification: 'Not Verified',
  },
  {
    id: 'blog-intl',
    category: 'Content & Discovery',
    label: 'Blog (International)',
    description: 'Open the YouVersion blog in a specific language, optionally to a post.',
    urlTemplate: 'https://bible.com/blog/{LANGUAGE_TAG}/',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [
      { key: 'LANGUAGE_TAG', label: 'Language Tag', type: 'text', required: true, placeholder: 'e.g. es' },
    ],
    optionalParams: [
      { key: 'p', label: 'Blog Post ID', type: 'numeric', required: false, placeholder: 'e.g. 12345' },
    ],
    priority: 'High',
    verification: 'Not Verified',
  },
  {
    id: 'explore-churches',
    category: 'Content & Discovery',
    label: 'Churches View',
    description: 'Open the Churches view in Discover.',
    urlTemplate: '/explore/churches',
    scheme: 'HTTP(S)',
    sources: ['Email'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Medium',
    verification: 'Working',
  },
  {
    id: 'explore-churches-near-me',
    category: 'Content & Discovery',
    label: 'Churches Near Me',
    description: 'Open the Churches Near Me view.',
    urlTemplate: '/explore/churches-near-me',
    scheme: 'HTTP(S)',
    sources: ['Email'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Medium',
    verification: 'Working',
  },
  {
    id: 'in-app-share-plan',
    category: 'Content & Discovery',
    label: 'Plans with Friends Share Link',
    description: 'In-app generated link to invite someone to a Plans with Friends plan.',
    urlTemplate: 'https://www.bible.com/p/{UUID}/{PLAN_ID}',
    scheme: 'HTTP(S)',
    sources: ['In-App'],
    requiredParams: [
      { key: 'UUID', label: 'Invite UUID', type: 'text', required: true, placeholder: 'UUID from Firebase backend' },
      { key: 'PLAN_ID', label: 'Plan ID', type: 'numeric', required: true, placeholder: 'e.g. 60325' },
    ],
    optionalParams: [],
    priority: 'Low',
    verification: 'Working',
    notes: 'Generated by Firebase backend. Displays the inviting user and invited plan.',
  },

  // ─── Organizations & Churches (3) ───────────────────────────────────────────
  {
    id: 'organization-page',
    category: 'Organizations & Churches',
    label: 'Organization Page',
    description: 'Open a specific organization/church partner page.',
    urlTemplate: 'https://bible.com/organizations/{ORGANIZATION_ID}',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [
      { key: 'ORGANIZATION_ID', label: 'Organization ID', type: 'text', required: true, placeholder: 'e.g. 5923a1f7-cf0a-4832-9bcc-b88aca5c514a' },
    ],
    optionalParams: [],
    priority: 'Medium',
    verification: 'Not Verified',
  },
  {
    id: 'organizations-following',
    category: 'Organizations & Churches',
    label: 'Following Organizations',
    description: "Open the user's followed organizations view.",
    urlTemplate: 'https://bible.com/organizations',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Medium',
    verification: 'Not Verified',
  },
  {
    id: 'share-plan-link',
    category: 'Organizations & Churches',
    label: 'Share Plan Link',
    description: 'Shareable link to a specific reading plan.',
    urlTemplate: 'https://www.bible.com/r/{PLAN_ID}',
    scheme: 'HTTP(S)',
    sources: ['In-App'],
    requiredParams: [
      { key: 'PLAN_ID', label: 'Plan ID', type: 'numeric', required: true, placeholder: 'e.g. 60325' },
    ],
    optionalParams: [],
    priority: 'Low',
    verification: 'Not Verified',
  },

  // ─── Settings & Account (12) ─────────────────────────────────────────────────
  {
    id: 'notifications-inbox',
    category: 'Settings & Account',
    label: 'Notifications Inbox',
    description: 'Open the notifications inbox in-app.',
    urlTemplate: 'https://www.bible.com/notifications',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Low',
    verification: 'Not Verified',
    notes: 'Use https://bible.com/settings for email links instead.',
  },
  {
    id: 'notifications-settings',
    category: 'Settings & Account',
    label: 'Notification Settings',
    description: 'Open notification settings.',
    urlTemplate: 'https://www.bible.com/notifications/settings',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'High',
    verification: 'Not Verified',
    notes: 'Use https://bible.com/settings for email links instead.',
  },
  {
    id: 'settings-language',
    category: 'Settings & Account',
    label: 'Language Settings',
    description: 'Open language settings (app interface, Bible text, and plans language selectors).',
    urlTemplate: 'https://www.bible.com/settings/language',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'High',
    verification: 'Not Verified',
    notes: 'Bible.com 404s on this path.',
  },
  {
    id: 'settings-main',
    category: 'Settings & Account',
    label: 'Settings',
    description: 'Open the main settings view.',
    urlTemplate: 'https://www.bible.com/settings',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Medium',
    verification: 'Not Verified',
  },
  {
    id: 'settings-kids',
    category: 'Settings & Account',
    label: 'Kids Bible Experience Settings',
    description: 'Open the Kids Bible Experience setting.',
    urlTemplate: 'https://www.bible.com/settings/kids',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Low',
    verification: 'Not Verified',
    notes: 'Behavior varies between iOS and Android. May be deprecated with future Mode 1 changes.',
  },
  {
    id: 'help',
    category: 'Settings & Account',
    label: 'Help',
    description: 'Open the YouVersion help site.',
    urlTemplate: 'https://www.bible.com/help',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Medium',
    verification: 'Not Verified',
  },
  {
    id: 'privacy',
    category: 'Settings & Account',
    label: 'Privacy Policy',
    description: 'Open the privacy policy page.',
    urlTemplate: 'https://www.bible.com/privacy',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Low',
    verification: 'Not Verified',
  },
  {
    id: 'terms',
    category: 'Settings & Account',
    label: 'Terms of Use',
    description: 'Open the terms of use page.',
    urlTemplate: 'https://www.bible.com/terms',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Low',
    verification: 'Not Verified',
  },
  {
    id: 'votd-subscription',
    category: 'Settings & Account',
    label: 'VOTD Subscription',
    description: 'Open VOTD notification settings, optionally with a notification token.',
    urlTemplate: 'https://www.bible.com/vod_subscriptions',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [
      { key: 'token', label: 'Notification Token', type: 'text', required: false, placeholder: 'notification token' },
    ],
    priority: 'Medium',
    verification: 'Not Verified',
    notes: 'Token does not work on web fallback; still requires re-auth.',
  },
  {
    id: 'unsubscribe',
    category: 'Settings & Account',
    label: 'Unsubscribe',
    description: 'Unsubscribe from email communications.',
    urlTemplate: 'https://www.bible.com/unsubscribe',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [
      { key: 'product', label: 'Product', type: 'select', required: false, options: [{ value: 'bible', label: 'Bible App' }, { value: 'bafk', label: 'BAFK' }] },
      { key: 'type', label: 'Email Type', type: 'select', required: false, options: [{ value: 'newsletter', label: 'Newsletter (Bible & BAFK)' }, { value: 'digest', label: 'Digest (BAFK only)' }] },
      { key: 'token', label: 'Notification Token', type: 'text', required: false, placeholder: 'notification token' },
    ],
    priority: 'High',
    verification: 'Not Verified',
  },
  {
    id: 'unsubscribe-manage',
    category: 'Settings & Account',
    label: 'Unsubscribe Manage',
    description: 'Open the full unsubscribe management page.',
    urlTemplate: 'https://www.bible.com/unsubscribe/manage',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [
      { key: 'token', label: 'Notification Token', type: 'text', required: false, placeholder: 'notification token', hint: 'Auto-authenticates when present' },
    ],
    priority: 'High',
    verification: 'Not Verified',
  },
  {
    id: 'share-app-link',
    category: 'Settings & Account',
    label: 'Share App Link',
    description: 'In-app generated link for sharing the app or adding a friend (exact URL path unknown).',
    urlTemplate: 'https://app.bible.com/{path}',
    scheme: 'HTTP(S)',
    sources: ['In-App'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Low',
    verification: 'Not Verified',
    isReferenceOnly: true,
    notes: 'Exact URL path segments are unknown — generated by the app. Treat as reference only.',
  },

  // ─── BAFK (4) ────────────────────────────────────────────────────────────────
  {
    id: 'bafk-landing-ba',
    category: 'BAFK',
    label: 'BAFK Landing (via BA)',
    description: 'Open the BAFK landing page inside the main Bible App.',
    urlTemplate: 'https://www.bible.com/kids',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'High',
    verification: 'Not Verified',
    notes: 'Opens inside the main BA, not BAFK itself.',
  },
  {
    id: 'bafk-website',
    category: 'BAFK',
    label: 'BAFK Website',
    description: 'Open the BAFK website in an in-app browser.',
    urlTemplate: 'https://www.bibleappforkids.com',
    scheme: 'HTTP(S)',
    sources: ['Push', 'In-App', 'Email', 'Social', 'Blog'],
    requiredParams: [],
    optionalParams: [],
    priority: 'High',
    verification: 'Not Verified',
    notes: 'Opens inside the main BA, not BAFK itself.',
  },
  {
    id: 'bafk-open',
    category: 'BAFK',
    label: 'Open BAFK',
    description: 'Open the BAFK app.',
    urlTemplate: 'bafk://',
    scheme: 'Other',
    sources: ['Push'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Low',
    verification: 'Working',
  },
  {
    id: 'bafk-story',
    category: 'BAFK',
    label: 'BAFK Specific Story',
    description: 'Open a specific story in BAFK.',
    urlTemplate: 'bafk://stories/{STORY_ID}',
    scheme: 'Other',
    sources: ['Push'],
    requiredParams: [
      { key: 'STORY_ID', label: 'Story ID', type: 'numeric', required: true, placeholder: 'e.g. 123' },
    ],
    optionalParams: [],
    priority: 'Low',
    verification: 'Working',
  },

  // ─── BAL (4) ────────────────────────────────────────────────────────────────
  {
    id: 'bal-votd',
    category: 'BAL',
    label: 'BAL: Today / Share VOTD',
    description: 'BAL Today view. Pass share=true to open the VOTD share sheet.',
    urlTemplate: '/?_navigationIndex=0',
    scheme: 'Other',
    sources: ['Push'],
    requiredParams: [],
    optionalParams: [
      { key: 'share', label: 'Open Share Sheet', type: 'select', required: false, options: [{ value: 'true', label: 'Yes' }] },
    ],
    priority: 'Low',
    verification: 'Not Verified',
    notes: 'BAL uses a key/value pair: key = "route", value = this URL template. 200-character limit on the value.',
  },
  {
    id: 'bal-reader',
    category: 'BAL',
    label: 'BAL: Reader',
    description: 'BAL Reader view. Optionally pass a USFM reference.',
    urlTemplate: '/?_navigationIndex=1',
    scheme: 'Other',
    sources: ['Push'],
    requiredParams: [],
    optionalParams: [
      { key: 'reference', label: 'USFM Reference', type: 'text', required: false, placeholder: 'e.g. JHN.3.16', hint: 'BAL does not support ranges (JHN.1.1-5) — use JHN.1.1+JHN.1.2 format' },
      { key: 'version', label: 'Version', type: 'numeric', required: false, placeholder: '0', hint: "Pass 0 to keep the user's current version" },
    ],
    priority: 'Low',
    verification: 'Not Verified',
    notes: "BAL uses a key/value pair: key = \"route\", value = this URL template. 200-character limit. USFM ranges not supported — use + notation.",
  },
  {
    id: 'bal-guides',
    category: 'BAL',
    label: 'BAL: Guides',
    description: 'BAL Guides view.',
    urlTemplate: '/?_navigationIndex=2',
    scheme: 'Other',
    sources: ['Push'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Low',
    verification: 'Not Verified',
    notes: 'BAL uses a key/value pair: key = "route", value = this URL template. 200-character limit.',
  },
  {
    id: 'bal-profile',
    category: 'BAL',
    label: 'BAL: Profile',
    description: 'BAL Profile view.',
    urlTemplate: '/?_navigationIndex=3',
    scheme: 'Other',
    sources: ['Push'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Low',
    verification: 'Not Verified',
    notes: 'BAL uses a key/value pair: key = "route", value = this URL template. 200-character limit.',
  },

  // ─── Transactional / Automation (12) ─────────────────────────────────────────
  {
    id: 'tx-badge-earned',
    category: 'Transactional / Automation',
    label: 'Badge Earned / Leveled Up',
    description: 'Transactional: Links to a user badge award page (badge_earned, badge_leveled_up events).',
    urlTemplate: 'https://www.bible.com/users/{{.Data.user_id}}/badges/{{.Data.achievement_id}}/award',
    scheme: 'HTTP(S)',
    sources: ['Push (Transactional)'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Low',
    verification: 'Not Verified',
    isReferenceOnly: true,
  },
  {
    id: 'tx-contact-joined',
    category: 'Transactional / Automation',
    label: 'Contact Joined',
    description: "Transactional: Links to the new contact's profile (contact_joined event).",
    urlTemplate: 'https://www.bible.com/users/{{.Data.contact_id}}',
    scheme: 'HTTP(S)',
    sources: ['Push (Transactional)'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Low',
    verification: 'Not Verified',
    isReferenceOnly: true,
  },
  {
    id: 'tx-friendship-accept',
    category: 'Transactional / Automation',
    label: 'Friendship Accepted',
    description: "Transactional: Links to the friend's profile (friendships_accept event).",
    urlTemplate: 'https://www.bible.com/users/{{.Data.friend_id}}',
    scheme: 'HTTP(S)',
    sources: ['Push (Transactional)'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Low',
    verification: 'Not Verified',
    isReferenceOnly: true,
  },
  {
    id: 'tx-friendship-offer',
    category: 'Transactional / Automation',
    label: 'Friendship Offered',
    description: "Transactional: Links to the offering user's profile (friendships_offer event).",
    urlTemplate: 'https://www.bible.com/users/{{.Data.offering_id}}',
    scheme: 'HTTP(S)',
    sources: ['Push (Transactional)'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Low',
    verification: 'Not Verified',
    isReferenceOnly: true,
  },
  {
    id: 'tx-friendship-pending',
    category: 'Transactional / Automation',
    label: 'Friendship Pending',
    description: 'Transactional: Links to friendship requests (friendships_pending event).',
    urlTemplate: 'https://www.bible.com/friendships/requests',
    scheme: 'HTTP(S)',
    sources: ['Push (Transactional)'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Low',
    verification: 'Not Verified',
    isReferenceOnly: true,
    notes: 'Fallback currently goes to Bible.com/app.',
  },
  {
    id: 'tx-org-post',
    category: 'Transactional / Automation',
    label: 'Organization Post',
    description: 'Transactional: Links to an organization post (organizations_post event).',
    urlTemplate: 'youversion://organizations/{{.Data.organization_id}}/posts/{{.Data.organizations_post_id}}',
    scheme: 'Other',
    sources: ['Push (Transactional)'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Low',
    verification: 'Not Verified',
    isReferenceOnly: true,
  },
  {
    id: 'tx-plans-friends-action',
    category: 'Transactional / Automation',
    label: 'Plans with Friends Action',
    description: 'Transactional: Dynamic URL from Braze data (plans_with_friends_accepted, _comment, _invitation events).',
    urlTemplate: '{{.Data.action_url}}',
    scheme: 'HTTP(S)',
    sources: ['Push (Transactional)'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Low',
    verification: 'Not Verified',
    isReferenceOnly: true,
  },
  {
    id: 'tx-my-plans',
    category: 'Transactional / Automation',
    label: 'My Plans (Transactional)',
    description: 'Transactional: Links to My Plans (plans_with_friends_start_date_changed, view my plans events).',
    urlTemplate: 'https://www.bible.com/my-plans',
    scheme: 'HTTP(S)',
    sources: ['Push (Transactional)', 'Email (Transactional)'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Low',
    verification: 'Not Verified',
    isReferenceOnly: true,
  },
  {
    id: 'tx-prayer',
    category: 'Transactional / Automation',
    label: 'Prayer Notifications',
    description: 'Transactional: Links to a specific prayer (prayers_answered, _archived, _commented, _prayed_for_you, _shared, _updated events).',
    urlTemplate: 'https://www.bible.com/prayers/{{.Data.prayer_id}}',
    scheme: 'HTTP(S)',
    sources: ['Push (Transactional)'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Low',
    verification: 'Not Verified',
    isReferenceOnly: true,
  },
  {
    id: 'tx-today',
    category: 'Transactional / Automation',
    label: 'Today (VOTD Comment)',
    description: 'Transactional: Links to the Today feed (votd_comment_added event).',
    urlTemplate: 'https://www.bible.com/today',
    scheme: 'HTTP(S)',
    sources: ['Push (Transactional)'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Low',
    verification: 'Not Verified',
    isReferenceOnly: true,
  },
  {
    id: 'tx-yv4c-plan',
    category: 'Transactional / Automation',
    label: 'YV4C Featured Plan',
    description: 'Transactional: Dynamic plan URL from Braze (yv4c_featured_plan event).',
    urlTemplate: '{{.Data.plan_url}}',
    scheme: 'HTTP(S)',
    sources: ['Push (Transactional)'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Low',
    verification: 'Not Verified',
    isReferenceOnly: true,
  },
  {
    id: 'tx-forgot-password',
    category: 'Transactional / Automation',
    label: 'Forgot Password',
    description: 'Transactional: Password reset link (AmbulanceForgotPassword email).',
    urlTemplate: 'reset_url',
    scheme: 'HTTP(S)',
    sources: ['Email (Transactional)'],
    requiredParams: [],
    optionalParams: [],
    priority: 'Low',
    verification: 'Not Verified',
    isReferenceOnly: true,
  },
];
```

- [ ] **Step 2: Verify TypeScript compiles**
```bash
bun run typecheck
```
Expected: no errors

- [ ] **Step 3: Commit**
```bash
git add src/lib/data/deeplink-inventory-data.ts
git commit -m "feat(inventory): add all 74 deeplink entries to static data file"
```

---

## Task 3: DeeplinkEntryRow Component

**Files:**
- Create: `src/components/inventory/DeeplinkEntryRow.tsx`

- [ ] **Step 1: Create the component**

`src/components/inventory/DeeplinkEntryRow.tsx`:
```typescript
'use client';

import type { DeeplinkEntry } from '@/lib/data/deeplink-inventory-data';

interface DeeplinkEntryRowProps {
  entry: DeeplinkEntry;
  isSelected: boolean;
  onSelect: () => void;
}

function VerificationDot({ status }: { status: DeeplinkEntry['verification'] }) {
  const classes: Record<DeeplinkEntry['verification'], string> = {
    Working: 'bg-green-500',
    'Not Verified': 'bg-amber-400',
    Broken: 'bg-red-500',
  };
  return (
    <span
      title={status}
      className={`mt-[3px] h-2.5 w-2.5 flex-shrink-0 rounded-full ${classes[status]}`}
    />
  );
}

function PriorityBadge({ priority }: { priority: DeeplinkEntry['priority'] }) {
  const classes: Record<DeeplinkEntry['priority'], string> = {
    High: 'bg-red-50 text-[#FF3D4D] ring-red-200',
    Medium: 'bg-amber-50 text-amber-700 ring-amber-200',
    Low: 'bg-gray-50 text-gray-500 ring-gray-200',
  };
  return (
    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${classes[priority]}`}>
      {priority}
    </span>
  );
}

const SOURCE_LABELS: Record<string, string> = {
  Push: 'Push',
  'In-App': 'In-App',
  Email: 'Email',
  Social: 'Social',
  Blog: 'Blog',
};

function normalizeSource(s: string): string {
  if (s.includes('Push')) return 'Push';
  if (s.toLowerCase().includes('in-app') || s.toLowerCase().includes('in app')) return 'In-App';
  if (s.includes('Email')) return 'Email';
  if (s.includes('Social')) return 'Social';
  if (s.includes('Blog')) return 'Blog';
  return s;
}

export default function DeeplinkEntryRow({ entry, isSelected, onSelect }: DeeplinkEntryRowProps) {
  const uniqueSources = [...new Set(entry.sources.map(normalizeSource))];

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex w-full items-start gap-3 rounded-2xl px-4 py-3 text-left transition-all ${
        isSelected
          ? 'bg-[#FF3D4D]/5 ring-1 ring-[#FF3D4D]/20'
          : 'hover:bg-[rgba(18,18,18,0.03)]'
      }`}
    >
      <VerificationDot status={entry.verification} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-sm font-semibold text-[#121212]">{entry.label}</span>
          {entry.isReferenceOnly && (
            <span className="rounded-full bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-600 ring-1 ring-purple-200">
              Reference
            </span>
          )}
          {entry.warning && (
            <span title={entry.warning} aria-label="Warning" className="text-sm leading-none">
              ⚠️
            </span>
          )}
        </div>
        <p className="mt-0.5 text-xs text-[#636161]">{entry.description}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          <PriorityBadge priority={entry.priority} />
          {uniqueSources.map((src) => (
            <span
              key={src}
              className="rounded-full bg-[rgba(18,18,18,0.05)] px-2 py-0.5 text-[10px] text-[#828080]"
            >
              {SOURCE_LABELS[src] ?? src}
            </span>
          ))}
        </div>
      </div>
    </button>
  );
}
```

- [ ] **Step 2: Typecheck**
```bash
bun run typecheck
```

- [ ] **Step 3: Commit**
```bash
git add src/components/inventory/DeeplinkEntryRow.tsx
git commit -m "feat(inventory): add DeeplinkEntryRow component"
```

---

## Task 4: DeeplinkBuilderPanel — Params + URL Preview + Copy + Branch + QR

**Files:**
- Create: `src/components/inventory/DeeplinkBuilderPanel.tsx`

**Key note on version state:** `useUsfmBuilder` does NOT return `versionId`/`setVersionId`. Manage version state locally with `useState('1')` and pass it to `UsfmPassageBuilder` via the `versionId` / `onVersionChange` props.

- [ ] **Step 1: Read the Branch and QR import pattern from HomePageClient**

```bash
grep -n 'createBranchLink\|generateQrSvg\|downloadQrAsPng\|qrContainerRef\|setBranchUrl\|branchUrl' src/components/pages/HomePageClient.tsx | head -30
```

This confirms the exact function signatures before importing them.

- [ ] **Step 2: Create the component**

`src/components/inventory/DeeplinkBuilderPanel.tsx`:
```typescript
'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import UsfmPassageBuilder from '@/components/UsfmPassageBuilder';
import { useUsfmBuilder } from '@/hooks/use-usfm-builder';
import { useUserVersions } from '@/hooks/use-user-versions';
import { generateQrSvg, downloadQrAsPng } from '@/lib/utils/qr';
import { createBranchLink } from '@/lib/utils/branch';
import { resolveInventoryUrl } from '@/lib/utils/inventory';
import type { Channel, DeeplinkEntry, DeeplinkParam } from '@/lib/data/deeplink-inventory-data';

const CHANNELS: { value: Channel; label: string }[] = [
  { value: 'push', label: 'Push' },
  { value: 'in-app', label: 'In-App' },
  { value: 'email', label: 'Email' },
];

function ParamInput({
  param,
  value,
  onChange,
}: {
  param: DeeplinkParam;
  value: string;
  onChange: (v: string) => void;
}) {
  if (param.type === 'select') {
    return (
      <select
        className="yv-input yv-select"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">— select —</option>
        {param.options?.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    );
  }
  return (
    <input
      className="yv-input"
      inputMode={param.type === 'numeric' ? 'numeric' : 'text'}
      placeholder={param.placeholder ?? `Enter ${param.label.toLowerCase()}`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

interface DeeplinkBuilderPanelProps {
  entry: DeeplinkEntry;
}

export default function DeeplinkBuilderPanel({ entry }: DeeplinkBuilderPanelProps) {
  const { versions, addVersion, updateVersion, deleteVersion, fetchVersionInfo } =
    useUserVersions([]);
  const versionsSorted = useMemo(
    () => [...versions].sort((a, b) => a.name.localeCompare(b.name)),
    [versions],
  );

  // versionId is NOT returned by useUsfmBuilder — manage it locally
  const [versionId, setVersionId] = useState('1');
  const {
    selBook, selChapter, selFrom, selTo, liveUsfm,
    setSelBook, setSelChapter, setSelFrom, setSelTo,
    reset: resetUsfm,
  } = useUsfmBuilder();

  const [paramValues, setParamValues] = useState<Record<string, string>>({});
  const [selectedChannel, setSelectedChannel] = useState<Channel>('push');
  const [copied, setCopied] = useState(false);
  const [creating, setCreating] = useState(false);
  const [branchUrl, setBranchUrl] = useState<string | null>(null);
  const [branchError, setBranchError] = useState<string | null>(null);
  const [qrSvg, setQrSvg] = useState('');
  const qrContainerRef = useRef<HTMLDivElement>(null);

  // Reset all state when the selected entry changes
  useEffect(() => {
    setParamValues({});
    setSelectedChannel('push');
    setVersionId('1');
    resetUsfm();
    setCopied(false);
    setBranchUrl(null);
    setBranchError(null);
    setQrSvg('');
  }, [entry.id, resetUsfm]);

  const hasUsfmParam = useMemo(
    () => [...entry.requiredParams, ...entry.optionalParams].some((p) => p.type === 'usfm'),
    [entry],
  );

  const allValues = useMemo((): Record<string, string> => {
    const vals: Record<string, string> = { ...paramValues };
    if (hasUsfmParam) {
      vals['version_id'] = versionId;
      vals['USFM'] = liveUsfm;
    }
    return vals;
  }, [paramValues, hasUsfmParam, versionId, liveUsfm]);

  const resolvedUrl = useMemo(
    () => resolveInventoryUrl(entry, allValues, selectedChannel),
    [entry, allValues, selectedChannel],
  );

  const urlHasUnfilledPlaceholders = resolvedUrl.includes('{');

  const setParam = useCallback((key: string, value: string) => {
    setParamValues((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleCopy = useCallback(async () => {
    await navigator.clipboard.writeText(resolvedUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [resolvedUrl]);

  const handleCreateBranchLink = useCallback(async () => {
    if (!resolvedUrl || urlHasUnfilledPlaceholders) return;
    setCreating(true);
    setBranchError(null);
    setBranchUrl(null);
    setQrSvg('');
    try {
      const url = await createBranchLink(resolvedUrl);
      setBranchUrl(url);
      setQrSvg(generateQrSvg(url));
    } catch (err) {
      setBranchError(err instanceof Error ? err.message : 'Failed to create Branch link');
    } finally {
      setCreating(false);
    }
  }, [resolvedUrl, urlHasUnfilledPlaceholders]);

  const showChannelSelector =
    entry.channelVariants && Object.keys(entry.channelVariants).length > 1;

  const nonUsfmRequired = entry.requiredParams.filter((p) => p.type !== 'usfm');
  const nonUsfmOptional = entry.optionalParams.filter((p) => p.type !== 'usfm');

  // Reference-only card
  if (entry.isReferenceOnly) {
    return (
      <div className="flex flex-col gap-4">
        <div>
          <span className="yv-label">{entry.label}</span>
          <p className="mt-1 text-sm text-[#636161]">{entry.description}</p>
        </div>
        <div className="yv-field">
          <label className="yv-subtle">URL Pattern</label>
          <pre className="mt-1 overflow-x-auto rounded-xl bg-[rgba(18,18,18,0.04)] p-3 text-xs text-[#474545]">
            {entry.urlTemplate}
          </pre>
        </div>
        {entry.notes && (
          <p className="rounded-xl bg-[rgba(18,18,18,0.03)] p-3 text-xs text-[#828080]">
            {entry.notes}
          </p>
        )}
        <button
          type="button"
          className="yv-button-secondary"
          onClick={() => navigator.clipboard.writeText(entry.urlTemplate)}
        >
          Copy Pattern
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <span className="yv-label">{entry.label}</span>
        <p className="mt-1 text-sm text-[#636161]">{entry.description}</p>
      </div>

      {showChannelSelector && (
        <div className="yv-field">
          <label className="yv-subtle">Channel</label>
          <div className="flex gap-2">
            {CHANNELS.filter((c) => entry.channelVariants![c.value]).map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => setSelectedChannel(c.value)}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-all ${
                  selectedChannel === c.value
                    ? 'bg-[#121212] text-white'
                    : 'bg-[rgba(18,18,18,0.05)] text-[#636161] hover:bg-[rgba(18,18,18,0.1)]'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {hasUsfmParam && (
        <UsfmPassageBuilder
          idPrefix={`inv-${entry.id}`}
          versionsSorted={versionsSorted}
          versionId={versionId}
          onVersionChange={setVersionId}
          addVersion={addVersion}
          updateVersion={updateVersion}
          deleteVersion={deleteVersion}
          fetchVersionInfo={fetchVersionInfo}
          selBook={selBook}
          selChapter={selChapter}
          selFrom={selFrom}
          selTo={selTo}
          setSelBook={setSelBook}
          setSelChapter={setSelChapter}
          setSelFrom={setSelFrom}
          setSelTo={setSelTo}
          onReset={resetUsfm}
        />
      )}

      {nonUsfmRequired.map((param) => (
        <div key={param.key} className="yv-field">
          <label className="yv-subtle">
            {param.label} <span className="text-[#FF3D4D]">*</span>
          </label>
          <ParamInput
            param={param}
            value={paramValues[param.key] ?? ''}
            onChange={(v) => setParam(param.key, v)}
          />
          {param.hint && <p className="mt-1 text-xs text-[#828080]">{param.hint}</p>}
        </div>
      ))}

      {nonUsfmOptional.length > 0 && (
        <details className="group">
          <summary className="cursor-pointer select-none text-sm font-semibold text-[#828080] hover:text-[#121212]">
            Optional parameters ({nonUsfmOptional.length})
          </summary>
          <div className="mt-3 flex flex-col gap-3">
            {nonUsfmOptional.map((param) => (
              <div key={param.key} className="yv-field">
                <label className="yv-subtle">{param.label}</label>
                <ParamInput
                  param={param}
                  value={paramValues[param.key] ?? ''}
                  onChange={(v) => setParam(param.key, v)}
                />
                {param.hint && <p className="mt-1 text-xs text-[#828080]">{param.hint}</p>}
              </div>
            ))}
          </div>
        </details>
      )}

      {entry.notes && (
        <p className="rounded-xl bg-[rgba(18,18,18,0.03)] p-3 text-xs text-[#828080]">
          {entry.notes}
        </p>
      )}

      <div className="yv-field">
        <label className="yv-subtle">Resolved URL</label>
        <input readOnly className="yv-input font-mono text-xs" value={resolvedUrl} />
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          className="yv-button-secondary flex-1"
          onClick={handleCopy}
          disabled={!resolvedUrl}
        >
          {copied ? 'Copied!' : 'Copy URL'}
        </button>
        <button
          type="button"
          className="yv-button-primary flex-1"
          onClick={handleCreateBranchLink}
          disabled={creating || !resolvedUrl || urlHasUnfilledPlaceholders}
        >
          {creating ? 'Creating…' : 'Create Branch Link'}
        </button>
      </div>

      {branchError && (
        <p className="text-sm text-[#FF3D4D]">{branchError}</p>
      )}

      {branchUrl && (
        <div className="yv-field">
          <label className="yv-subtle">Branch Link</label>
          <input readOnly className="yv-input font-mono text-xs" value={branchUrl} />
        </div>
      )}

      {qrSvg && (
        <div className="flex flex-col items-center gap-3">
          <div
            ref={qrContainerRef}
            className="rounded-2xl bg-white p-4 shadow-[0_4px_24px_rgba(18,18,18,0.08)]"
            dangerouslySetInnerHTML={{ __html: qrSvg }}
          />
          <button
            type="button"
            className="yv-button-ghost text-xs"
            onClick={() => downloadQrAsPng(qrContainerRef)}
          >
            Download QR
          </button>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Typecheck**
```bash
bun run typecheck
```
Fix any errors. Common issues:
- If `createBranchLink` signature differs from what's shown, read `src/lib/utils/branch.ts` and adjust the call.
- If `downloadQrAsPng` takes different arguments, read `src/lib/utils/qr.ts` and adjust.

- [ ] **Step 4: Commit**
```bash
git add src/components/inventory/DeeplinkBuilderPanel.tsx
git commit -m "feat(inventory): add DeeplinkBuilderPanel with params, URL preview, Branch link, and QR"
```

---

## Task 5: InventoryPageClient

**Files:**
- Create: `src/components/pages/InventoryPageClient.tsx`

- [ ] **Step 1: Create the component**

`src/components/pages/InventoryPageClient.tsx`:
```typescript
'use client';

import { useState, useMemo, useCallback } from 'react';
import {
  DEEPLINK_CATEGORIES,
  DEEPLINK_INVENTORY,
  type DeeplinkEntry,
} from '@/lib/data/deeplink-inventory-data';
import { filterDeeplinks } from '@/lib/utils/inventory';
import DeeplinkEntryRow from '@/components/inventory/DeeplinkEntryRow';
import DeeplinkBuilderPanel from '@/components/inventory/DeeplinkBuilderPanel';

export default function InventoryPageClient() {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [selectedEntry, setSelectedEntry] = useState<DeeplinkEntry | null>(null);

  const filteredEntries = useMemo(
    () => filterDeeplinks(DEEPLINK_INVENTORY, searchQuery),
    [searchQuery],
  );

  // When searching, auto-expand all categories that have matches
  const visibleExpanded = useMemo(() => {
    if (!searchQuery.trim()) return expandedCategories;
    return new Set(filteredEntries.map((e) => e.category));
  }, [searchQuery, filteredEntries, expandedCategories]);

  const toggleCategory = useCallback((category: string) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  }, []);

  const entriesByCategory = useMemo(() => {
    const map = new Map<string, DeeplinkEntry[]>();
    for (const cat of DEEPLINK_CATEGORIES) {
      const entries = filteredEntries.filter((e) => e.category === cat);
      if (entries.length > 0) map.set(cat, entries);
    }
    return map;
  }, [filteredEntries]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#121212]">Deeplink Inventory</h1>
        <p className="mt-1 text-sm text-[#636161]">
          Browse all 74 YouVersion deeplinks. Select one to build a tracked link.
        </p>
      </div>

      <input
        type="search"
        className="yv-input"
        placeholder="Search deeplinks…"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
        {/* Left column: category accordions */}
        <div className="flex flex-col gap-2">
          {entriesByCategory.size === 0 && (
            <p className="py-8 text-center text-sm text-[#828080]">
              No deeplinks match your search.
            </p>
          )}
          {DEEPLINK_CATEGORIES.map((category) => {
            const entries = entriesByCategory.get(category);
            if (!entries) return null;
            const isOpen = visibleExpanded.has(category);
            return (
              <div
                key={category}
                className="overflow-hidden rounded-2xl border border-[rgba(18,18,18,0.08)] bg-white"
              >
                <button
                  type="button"
                  className="flex w-full items-center justify-between px-4 py-3 text-left"
                  onClick={() => toggleCategory(category)}
                >
                  <span className="text-sm font-semibold text-[#121212]">{category}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#828080]">{entries.length}</span>
                    <svg
                      className={`h-4 w-4 text-[#828080] transition-transform ${isOpen ? 'rotate-180' : ''}`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </button>
                {isOpen && (
                  <div className="flex flex-col border-t border-[rgba(18,18,18,0.05)] py-1">
                    {entries.map((entry) => (
                      <DeeplinkEntryRow
                        key={entry.id}
                        entry={entry}
                        isSelected={selectedEntry?.id === entry.id}
                        onSelect={() => setSelectedEntry(entry)}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Right column: builder panel — sticky on desktop */}
        <div className="lg:sticky lg:top-24">
          {selectedEntry ? (
            <div className="rounded-2xl border border-[rgba(18,18,18,0.08)] bg-white p-5">
              {/* key resets all panel state when the entry changes */}
              <DeeplinkBuilderPanel key={selectedEntry.id} entry={selectedEntry} />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[rgba(18,18,18,0.12)] p-12 text-center">
              <p className="text-sm text-[#828080]">
                Select a deeplink from the left to build a tracked link.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Typecheck**
```bash
bun run typecheck
```

- [ ] **Step 3: Commit**
```bash
git add src/components/pages/InventoryPageClient.tsx
git commit -m "feat(inventory): add InventoryPageClient with search and accordions"
```

---

## Task 6: Server Page + Navigation

**Files:**
- Create: `src/app/(authenticated)/inventory/page.tsx`
- Modify: `src/components/Navigation.tsx`

- [ ] **Step 1: Create the server page**

`src/app/(authenticated)/inventory/page.tsx`:
```typescript
import InventoryPageClient from '@/components/pages/InventoryPageClient';

export default function InventoryPage() {
  return <InventoryPageClient />;
}
```

- [ ] **Step 2: Add Inventory to the nav**

In `src/components/Navigation.tsx`, find:
```typescript
const navItems = [
  { href: '/', label: 'Link Generator', shortLabel: 'Links' },
  { href: '/links', label: 'Link History', shortLabel: 'History' },
  { href: '/plans', label: 'Plan Collections', shortLabel: 'Plans' },
] as const;
```

Replace with:
```typescript
const navItems = [
  { href: '/', label: 'Link Generator', shortLabel: 'Links' },
  { href: '/links', label: 'Link History', shortLabel: 'History' },
  { href: '/plans', label: 'Plan Collections', shortLabel: 'Plans' },
  { href: '/inventory', label: 'Deeplink Inventory', shortLabel: 'Inventory' },
] as const;
```

The existing active-state logic `item.href === '/' ? isLinkGeneratorSection : currentPath === item.href` handles `/inventory` correctly via the else branch — no further changes needed.

- [ ] **Step 3: Typecheck**
```bash
bun run typecheck
```

- [ ] **Step 4: Commit**
```bash
git add src/app/(authenticated)/inventory/page.tsx src/components/Navigation.tsx
git commit -m "feat(inventory): add server page and Navigation link"
```

---

## Task 7: Quality Gates + Ship

- [ ] **Step 1: Run full quality gate**
```bash
bun run check
```
Fix any typecheck, lint, or test failures before continuing.

- [ ] **Step 2: Build**
```bash
bun run build
```
Fix any build errors.

- [ ] **Step 3: Verify manually in dev server**
```bash
bun run dev
```
Navigate to `http://localhost:3000/inventory` and confirm:
- "Deeplink Inventory" appears in the navigation
- 12 category accordions render (all collapsed by default)
- Typing in the search bar filters entries and auto-expands matching categories
- Selecting an entry opens the builder panel on the right
- USFM entries (e.g. "Bible Reader", "Audio Bible") show the `UsfmPassageBuilder`
- The "Audio Bible" entry shows the Push / In-App / Email channel selector
- Optional parameters collapse under a `<details>` disclosure element
- The Resolved URL field updates live as params are filled in
- The Copy URL button copies to clipboard
- Reference-only entries (all "Transactional / Automation" entries + `share-app-link`) show a read-only card with "Copy Pattern"
- Create Branch Link + QR code work end-to-end

- [ ] **Step 4: Ship**

Use the `gitlab-mr-ship` skill to push, create MR, wait for CI, check Greptile, and merge.

```bash
git push -u origin HEAD
```

---

## Self-Review

### Spec coverage

| Spec requirement | Covered in |
|-----------------|-----------|
| `/inventory` page route | Task 6 |
| Full-width search bar | Task 5 |
| Two-column layout | Task 5 |
| 12 category accordions, collapsed by default | Task 5 |
| Search auto-expands matching categories | Task 5 |
| Verification dot (green/yellow/red) | Task 3 |
| Priority badge (High/Medium/Low) | Task 3 |
| Channel source tags | Task 3 |
| Warning icon with tooltip | Task 3 |
| Reference-only badge | Task 3 |
| Channel selector (only when >1 variant) | Task 4 |
| Required params shown first | Task 4 |
| Optional params in collapsible disclosure | Task 4 |
| `usfm` type → `UsfmPassageBuilder` | Task 4 |
| Live URL preview | Task 4 |
| Copy URL | Task 4 |
| Create Branch Link | Task 4 |
| QR code | Task 4 |
| Reference-only card with Copy Pattern | Task 4 |
| All 74 entries in static data | Task 2 |
| `resolveInventoryUrl` utility + tests | Task 1 |
| `filterDeeplinks` utility + tests | Task 1 |
| Navigation entry | Task 6 |

All requirements covered. ✓

### Type consistency

- `DeeplinkEntry`, `DeeplinkParam`, `Channel`, `Priority`, `VerificationStatus`, `ParamType` — defined in Task 1; used identically in Tasks 3, 4, 5.
- `resolveInventoryUrl(entry, values, channel)` — defined Task 1, called Task 4.
- `filterDeeplinks(entries, query)` — defined Task 1, called Task 5.
- `UsfmPassageBuilder` props — matches existing component exactly (`idPrefix`, `versionsSorted`, `versionId`, `onVersionChange`, `addVersion`, `updateVersion`, `deleteVersion`, `fetchVersionInfo`, `selBook`, `selChapter`, `selFrom`, `selTo`, `setSelBook`, `setSelChapter`, `setSelFrom`, `setSelTo`, `onReset`).
- `versionId` managed locally in `DeeplinkBuilderPanel` — not from `useUsfmBuilder` (confirmed hook does not return it).

### Placeholder scan

None found. ✓
