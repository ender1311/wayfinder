# Deeplink Inventory — Design Spec

**Date:** 2026-04-23
**Status:** Approved
**Branch:** to be determined at implementation time

---

## Overview

A `/inventory` page that surfaces all 74 YouVersion deeplinks as a searchable, categorized reference. Non-technical users can browse by category, read documentation, fill in required parameters, and launch the full link builder (Branch link + QR code) without knowing the URL structure.

---

## Goals

- One place to discover every deeplink in the YouVersion ecosystem
- Non-technical-friendly: labels, descriptions, hints — no raw URL templates visible until the user wants them
- Reuses existing builder infrastructure (Branch link, QR code, USFM picker)
- Read-only reference cards for transactional (Braze `{{.Data.*}}`) entries that cannot be hand-built

---

## Non-Goals

- Live Google Sheet sync — data is static TypeScript; a human updates it when the sheet changes
- Authentication or write operations — this page is purely read + build
- Storing per-entry state in Zustand — all state is local React

---

## Page Layout

Two-column layout matching the existing `/` and `/plans` pages:

```
┌────────────────────────────────────────────┐
│ Search bar (full width)                    │
├────────────────────┬───────────────────────┤
│ Left column        │ Right column          │
│ Category accordion │ Builder panel         │
│ (collapsible)      │ (appears on select)   │
│                    │                       │
│ ▼ Scripture (8)    │ [Channel selector]    │
│   • Audio Bible    │ [Required params]     │
│   • Bible Reader   │ [Optional params]     │
│   …                │ [Live URL preview]    │
│ ▶ Reading Plans(6) │ [Copy URL]            │
│ ▶ Prayer (4)       │ [Create Branch Link]  │
│   …                │ [QR Code]             │
└────────────────────┴───────────────────────┘
```

- All categories collapsed by default on page load
- Search expands all matching categories and highlights matching entries
- Selecting an entry opens its builder panel in the right column
- On mobile: builder panel slides in as a sheet below the list

---

## Deeplink Entry Row Design

Each row inside a category accordion shows:

```
[●] Audio Bible                         [High] [Push] [In-App] [Email]
    Bible chapter with audio playback
```

- **Verification dot**: green = Working, yellow = Not Verified, red = Broken
- **Priority badge**: High (red), Medium (amber), Low (grey)
- **Channel tags**: pill badges for each source channel
- **Warning icon** (⚠️): shown when `warning` field is set (e.g. Broken entries)
- **Reference-only badge**: shown on transactional entries; clicking shows a read-only card instead of the builder

---

## Builder Panel

Shown in the right column when the user clicks an entry.

### Channel selector
Only shown when `channelVariants` contains more than one key. Radio buttons: Push | In-App | Email. Selecting a channel switches the URL template.

### Parameter inputs

`requiredParams` rendered first (always visible), `optionalParams` below a collapsible "Optional parameters" section.

Each param `type` renders as:
| type | Control |
|------|---------|
| `text` | `<input type="text">` |
| `numeric` | `<input inputMode="numeric">` |
| `select` | `<select>` with `options` array |
| `usfm` | Full `<UsfmPassageBuilder>` component |

### Live URL preview

A read-only `<input>` showing the resolved URL. Updates on every keystroke. Unfilled required params render their `{PLACEHOLDER}` literally (grayed out). Unfilled optional params are omitted from the URL.

### Action buttons

- **Copy URL** — copies resolved URL to clipboard
- **Create Branch Link** — calls the existing `/api/branch` route with the resolved URL; shows loading state and result
- **QR Code** — generates QR from resolved URL using the existing `QRCodeSection` component

### Reference-only card

For `isReferenceOnly: true` entries, the builder panel is replaced with:
- URL pattern displayed in a code block
- Description and notes
- **Copy pattern** button (copies the raw template string)
- No input fields, no Branch/QR buttons

---

## Data Model

```typescript
// src/lib/data/deeplink-inventory-data.ts

export type ParamType = 'text' | 'usfm' | 'numeric' | 'select';
export type Priority = 'High' | 'Medium' | 'Low';
export type VerificationStatus = 'Working' | 'Not Verified' | 'Broken';
export type Channel = 'push' | 'in-app' | 'email';

export interface DeeplinkParam {
  key: string;           // param key in URL, e.g. "version_id"
  label: string;         // human label, e.g. "Bible Version"
  type: ParamType;
  required: boolean;
  options?: { value: string; label: string }[];  // for select type
  placeholder?: string;  // shown in input
  hint?: string;         // shown as help text below input
}

export interface DeeplinkEntry {
  id: string;                   // unique slug, e.g. "audio-bible"
  category: string;             // category name, e.g. "Scripture"
  label: string;                // display name
  description: string;          // one-sentence description
  urlTemplate: string;          // primary URL template with {PARAM} placeholders
  scheme: 'HTTP(S)' | 'Other';
  sources: string[];            // e.g. ["Push", "In-App", "Email"]
  requiredParams: DeeplinkParam[];
  optionalParams: DeeplinkParam[];
  channelVariants?: Partial<Record<Channel, string>>;  // URL varies by channel
  priority: Priority;
  verification: VerificationStatus;
  warning?: string;             // explicit string shown as tooltip on ⚠️ icon; not auto-derived from `verification`
  notes?: string;               // additional context shown in panel
  isReferenceOnly?: boolean;    // true for transactional entries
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

export const DEEPLINK_INVENTORY: DeeplinkEntry[] = [
  // ... all 74 entries defined here
];
```

---

## Categories and Entries (all 74)

### Scripture (8 entries)
| ID | Label | URL Template | Priority | Verification |
|----|-------|-------------|----------|-------------|
| `scripture-bible-reader` | Bible Reader | `https://www.bible.com/bible/{version_id}/{USFM}` | High | Working |
| `audio-bible` | Audio Bible | Push/In-App: `…?audio=true` / Email: `…?audio=true&suppress_branch_meta=true` | High | Not Verified |
| `bible-reader-no-position` | Bible Reader (Keep Position) | `https://www.bible.com/bible/?suppress_branch_meta=true` | High | Not Verified |
| `bible-search` | Bible Search | `https://www.bible.com/search/bible?query={QUERY}` | Medium | Not Verified |
| `bible-versions` | Bible Versions | `https://www.bible.com/versions` | Medium | Working |
| `bible-languages` | Bible Languages | `https://www.bible.com/languages` | Medium | Not Verified |
| `bible-language-tag` | Bible Versions by Language | `https://www.bible.com/languages/{LANGUAGE_TAG}` | Medium | Not Verified |
| `native-bible-reader` | Native Bible Reader (Push/In-App only) | `youversion://bible` | High | Not Verified |

### Reading Plans (6 entries)
| ID | Label | URL Template | Priority | Verification |
|----|-------|-------------|----------|-------------|
| `find-plans` | Find Plans | `https://www.bible.com/reading-plans` | High | Not Verified |
| `specific-plan` | Specific Reading Plan | `https://www.bible.com/reading-plans/{PLAN_ID}` | High | Not Verified |
| `plan-day` | Specific Plan Day | `https://www.bible.com/reading-plans/{PLAN_ID}/day/{DAY}` | High | Not Verified |
| `plan-collection` | Plan Collection | `https://www.bible.com/reading-plans-collection/{COLLECTION_ID}` | High | Not Verified |
| `saved-plans` | Saved Plans | `https://www.bible.com/saved_plans` | Low | Not Verified |
| `my-plans` | My Plans | `https://www.bible.com/my-plans` | Low | Not Verified |

### Prayer (4 entries)
| ID | Label | URL Template | Priority | Verification |
|----|-------|-------------|----------|-------------|
| `prayer-view` | Prayer View | `https://www.bible.com/prayer` | High | Not Verified |
| `prayer-list` | Prayer List | `https://www.bible.com/prayers` | Medium | Not Verified |
| `prayer-add` | Add Prayer | `https://www.bible.com/prayers/add` | High | Not Verified |
| `guided-prayer` | Guided Prayer | `https://www.bible.com/guides/{GUIDE_ID}` | High | Not Verified |

### Stories & Guided Scripture (4 entries)
| ID | Label | URL Template | Priority | Verification |
|----|-------|-------------|----------|-------------|
| `guided-scripture` | Guided Scripture (Today) | `https://www.bible.com/stories` | High | Not Verified |
| `guided-scripture-id` | Specific Guided Scripture | `https://www.bible.com/stories/{STORY_ID}` | Medium | Not Verified |
| `votd` | Verse of the Day | `https://www.bible.com/verse-of-the-day` | High | Broken |
| `votd-image-share` | Verse Image Share | `https://www.bible.com/{LANGUAGE_TAG}/verse-of-the-day/{USFM}/{IMAGE_ID}` | High | Not Verified |

### Giving (5 entries)
| ID | Label | URL Template | Priority | Verification |
|----|-------|-------------|----------|-------------|
| `giving` | Giving | `https://www.bible.com/give` | High | Not Verified |
| `giving-history` | Giving History | `https://www.bible.com/give/history` | Medium | Not Verified |
| `giving-scheduled` | Scheduled Giving | `https://www.bible.com/give/scheduled` | Medium | Not Verified |
| `giving-impact` | Giving Impact | `https://www.bible.com/giving-impact` | Medium | Not Verified |
| `giving-donate` | Giving (Blog /donate) | `/donate` | Low | Not Verified |

### Social & Community (5 entries)
| ID | Label | URL Template | Priority | Verification |
|----|-------|-------------|----------|-------------|
| `connections` | Add Friends | `https://www.bible.com/connections` | High | Not Verified |
| `community` | Community | `https://www.bible.com/community` | Low | Not Verified |
| `friends` | Friends | `https://www.bible.com/friends` | Medium | Not Verified |
| `badges` | Badges | `https://www.bible.com/badges` | Low | Not Verified |
| `share-app` | Share App | `https://www.bible.com/share_app` | High | Not Verified |

### Content & Discovery (7 entries)
| ID | Label | URL Template | Priority | Verification |
|----|-------|-------------|----------|-------------|
| `today` | Today Feed / Open App | `https://www.bible.com/today` | High | Not Verified |
| `discover` | Discover | `https://www.bible.com/discover` | High | Not Verified |
| `blog-en` | Blog (English) | `https://bible.com/blog` | High | Not Verified |
| `blog-intl` | Blog (International) | `https://bible.com/blog/{LANGUAGE_TAG}/` | High | Not Verified |
| `explore-churches` | Churches View | `/explore/churches` | Medium | Working |
| `explore-churches-near-me` | Churches Near Me | `/explore/churches-near-me` | Medium | Working |
| `in-app-share-plan` | Plans with Friends Share Link | `https://www.bible.com/p/{UUID}/{PLAN_ID}` | Low | Working |

### Organizations & Churches (3 entries)
| ID | Label | URL Template | Priority | Verification |
|----|-------|-------------|----------|-------------|
| `organization-page` | Organization Page | `https://bible.com/organizations/{ORGANIZATION_ID}` | Medium | Not Verified |
| `organizations-following` | Following Organizations | `https://bible.com/organizations` | Medium | Not Verified |
| `share-plan-link` | Share Plan Link | `https://www.bible.com/r/{PLAN_ID}` | Low | Not Verified |

### Settings & Account (12 entries)
| ID | Label | URL Template | Priority | Verification |
|----|-------|-------------|----------|-------------|
| `notifications-inbox` | Notifications Inbox | `https://www.bible.com/notifications` | Low | Not Verified |
| `notifications-settings` | Notification Settings | `https://www.bible.com/notifications/settings` | High | Not Verified |
| `settings-language` | Language Settings | `https://www.bible.com/settings/language` | High | Not Verified |
| `settings-main` | Settings | `https://www.bible.com/settings` | Medium | Not Verified |
| `settings-kids` | Kids Bible Experience Settings | `https://www.bible.com/settings/kids` | Low | Not Verified |
| `help` | Help | `https://www.bible.com/help` | Medium | Not Verified |
| `privacy` | Privacy Policy | `https://www.bible.com/privacy` | Low | Not Verified |
| `terms` | Terms of Use | `https://www.bible.com/terms` | Low | Not Verified |
| `votd-subscription` | VOTD Subscription | `https://www.bible.com/vod_subscriptions` | Medium | Not Verified |
| `unsubscribe` | Unsubscribe | `https://www.bible.com/unsubscribe` | High | Not Verified |
| `unsubscribe-manage` | Unsubscribe Manage | `https://www.bible.com/unsubscribe/manage` | High | Not Verified |
| `share-app-link` | Share App Link | `https://app.bible.com/{xyz}/{xyz}` (exact params unknown — treat as reference-only) | Low | Not Verified |

### BAFK (4 entries)
| ID | Label | URL Template | Priority | Verification |
|----|-------|-------------|----------|-------------|
| `bafk-landing-ba` | BAFK Landing (via BA) | `https://www.bible.com/kids` | High | Not Verified |
| `bafk-website` | BAFK Website | `https://www.bibleappforkids.com` | High | Not Verified |
| `bafk-open` | Open BAFK | `bafk://` | Low | Working |
| `bafk-story` | BAFK Specific Story | `bafk://stories/{STORY_ID}` | Low | Working |

### BAL (4 entries — Push/In-App only, reference-style)
All BAL entries use `route` key/value format with 200-char limit on value.

| ID | Label | Route Value | Priority | Verification |
|----|-------|-------------|----------|-------------|
| `bal-votd` | BAL Share VOTD | `/?_navigationIndex=0` | Low | Not Verified |
| `bal-reader` | BAL Reader | `/?_navigationIndex=1` | Low | Not Verified |
| `bal-guides` | BAL Guides | `/?_navigationIndex=2` | Low | Not Verified |
| `bal-profile` | BAL Profile | `/?_navigationIndex=3` | Low | Not Verified |

### Transactional / Automation (12 entries — reference-only)
All entries are `isReferenceOnly: true`. These contain Braze liquid `{{.Data.*}}` variables that cannot be hand-filled.

| ID | Label | URL Pattern |
|----|-------|-------------|
| `tx-badge-earned` | Badge Earned / Leveled Up | `https://www.bible.com/users/{{.Data.user_id}}/badges/{{.Data.achievement_id}}/award` |
| `tx-contact-joined` | Contact Joined | `https://www.bible.com/users/{{.Data.contact_id}}` |
| `tx-friendship-accept` | Friendship Accepted | `https://www.bible.com/users/{{.Data.friend_id}}` |
| `tx-friendship-offer` | Friendship Offered | `https://www.bible.com/users/{{.Data.offering_id}}` |
| `tx-friendship-pending` | Friendship Pending | `https://www.bible.com/friendships/requests` |
| `tx-org-post` | Organization Post | `youversion://organizations/{{.Data.organization_id}}/posts/{{.Data.organizations_post_id}}` |
| `tx-plans-friends-action` | Plans with Friends Action | `{{.Data.action_url}}` |
| `tx-my-plans` | My Plans (Transactional) | `https://www.bible.com/my-plans` |
| `tx-prayer` | Prayer Notifications | `https://www.bible.com/prayers/{{.Data.prayer_id}}` |
| `tx-today` | Today (VOTD Comment) | `https://www.bible.com/today` |
| `tx-yv4c-plan` | YV4C Featured Plan | `{{.Data.plan_url}}` |
| `tx-forgot-password` | Forgot Password | `reset_url` |

---

## File Structure

Six new files; everything else is reused:

```
src/
  app/(authenticated)/
    inventory/
      page.tsx                          # thin server page → InventoryPageClient
  components/
    pages/
      InventoryPageClient.tsx           # search state + category accordions
    inventory/
      DeeplinkEntryRow.tsx              # single row inside a category
      DeeplinkBuilderPanel.tsx          # right-panel builder for selected entry
  lib/
    data/
      deeplink-inventory-data.ts        # all 74 DeeplinkEntry objects + types
```

### Reused (no changes needed)
- `src/components/UsfmPassageBuilder.tsx` — for `usfm` param type inputs
- `src/hooks/use-usfm-builder.ts` — USFM state management
- `src/components/VersionManager.tsx` — version management within UsfmPassageBuilder
- `src/stores/versions.ts` — version Zustand store
- `src/lib/utils/url-builder.ts` (`appendQuery`, `buildResolvedUrl` pattern)
- `/api/branch` route — Branch link creation
- QR code generation utilities

---

## State Management

No new Zustand store. All state is local React (`useState`):

| State | Owner | Description |
|-------|-------|-------------|
| `searchQuery` | `InventoryPageClient` | Current search string |
| `expandedCategories` | `InventoryPageClient` | Set of expanded category names |
| `selectedEntry` | `InventoryPageClient` | Currently selected `DeeplinkEntry \| null` |
| `paramValues` | `DeeplinkBuilderPanel` | `Record<string, string>` for text/numeric/select params |
| `selectedChannel` | `DeeplinkBuilderPanel` | `'push' \| 'in-app' \| 'email'` |
| USFM state | `DeeplinkBuilderPanel` | via `useUsfmBuilder()` hook |

### Search behaviour

`useMemo` derives visible entries from `DEEPLINK_INVENTORY` filtered by `searchQuery` (case-insensitive match on `label + description + category`). When a search is active, all categories with matches are auto-expanded.

### URL resolution

Template substitution follows the same pattern as the home page:

```typescript
function resolveUrl(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_, key) => values[key] ?? `{${key}}`);
}
```

For `channelVariants`, the resolved template is `entry.channelVariants[selectedChannel] ?? entry.urlTemplate`.

---

## Error Handling

- No external API calls during browsing — no loading states needed for the list itself
- Branch link creation reuses existing `/api/branch` error handling (shows error inline in panel)
- QR generation is local — no failure mode

---

## Navigation

Add **Inventory** link to `src/components/Navigation.tsx` alongside the existing Home / Plans links.

---

## Testing

- Unit tests for `resolveUrl` utility (required params substituted, optional omitted when empty, channel variant switching)
- Unit tests for search filter logic (case-insensitive, multi-field, empty query returns all)
- No new component tests (existing zero-component-test policy)

---

## Out of Scope

- Editing deeplink entries in the UI (data is static TypeScript)
- Syncing with the Google Sheet automatically
- Saving favourite/recent deeplinks (could be added later via a Zustand store)
- Any deeplink that requires live API data to build (all params are free-form text/numeric/select)
