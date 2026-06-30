# Braze API Efficiency — Design Spec

**Date:** 2026-04-23
**Branch:** `api-efficiency`
**Goal:** Reduce Vercel function invocations and DB load from Braze connected content calls by 10x.

---

## Problem

The Braze Liquid template makes 3 separate `connected_content` calls per user per campaign send — one per set ID (680, 621, 872). With tens of thousands of unique `plan_id` values across users, CDN cache hit rates are low for short TTLs. This produces:

- 3 Vercel function invocations per user
- Up to 6 Postgres queries per user (2 per set: `plan_collections` + `cache_plans_by_language`)
- Cache profile `database-lookup` = `s-maxage=3600` — entries expire hourly, so recurring daily campaigns get little benefit

---

## Solution

### New endpoint

```
GET /api/braze/plans/[planId]/in-any-set?ids=680,621,872
```

Replaces 3 separate calls with 1. Checks whether a plan belongs to **any** of the given sets.

**Response:**
```json
{ "exists": true }
```

**Validation (Zod):**
- `planId` path param: required non-empty string
- `ids` query param: required, comma-separated, parses to 1–20 non-empty set IDs
- Returns 400 for missing/invalid inputs, no-cache headers
- Returns 500 on DB error, logged as `[in-any-set] lookup failed { planId, setIds, error }`

**Cache profile:** `semi-static` → `s-maxage=86400, stale-while-revalidate=604800`

Plan-to-set membership changes rarely. A 24h fresh TTL with 7-day stale fallback means plan IDs from recurring daily campaigns are served from CDN cache on subsequent sends. Combined with the 3→1 call reduction, this is the path to 10x.

### Updated Braze template

```liquid
{% assign plan_id = custom_attribute.${plan_day_last_plan_id} %}
{% if plan_id != blank %}
{% connected_content
    https://wayfinder.youversion.com/api/braze/plans/{{plan_id}}/in-any-set?ids=680,621,872
    :method GET
    :cache_max_age 14400
    :content_type application/json
    :save result
%}
{% if result.exists %}true{% else %}false{% endif %}
{% else %}false{% endif %}
```

---

## Data layer

### New function: `hasPlanInAnySet`

Added to `src/lib/server/plan-collections.ts`.

```ts
hasPlanInAnySet(planId: string, setIds: string[]): Promise<boolean>
```

Mirrors the logic of `hasPlanInSet` but batches across all set IDs in two queries instead of N×2:

1. Check `plan_collections` table — `WHERE plan_id = $planId AND set_id = ANY($setIds) LIMIT 1`
2. If no match, check `cache_plans_by_language` — `WHERE set_id = ANY($setIds) AND plans @> '[{"id":"$planId"}]'::jsonb LIMIT 1`

Early-exits after table 1 if a match is found.

**Before:** up to 6 DB queries per user
**After:** up to 2 DB queries per user

### Validation schema

New schema `inAnySetQuerySchema` added to `src/lib/validation/schemas.ts`:
- `ids`: string → split on comma → array of non-empty strings, min 1, max 20

---

## File changes

| File | Change |
|---|---|
| `src/app/api/braze/plans/[planId]/in-any-set/route.ts` | New route handler |
| `src/app/api/braze/plans/[planId]/in-any-set/route.test.ts` | Tests for route |
| `src/lib/server/plan-collections.ts` | Add `hasPlanInAnySet` |
| `src/lib/validation/schemas.ts` | Add `inAnySetQuerySchema` |

---

## Tests

### Route (`route.test.ts`)

- Returns `{ exists: true }` with `semi-static` CDN cache headers on success
- Returns `{ exists: false }` when no set matches
- Returns 400 when `planId` is missing
- Returns 400 when `ids` param is missing
- Returns 400 when `ids` parses to empty array
- Returns 400 when more than 20 set IDs provided
- Returns 500 on DB error with no-cache headers

### Unit (`plan-collections.test.ts` or inline)

- Returns `true` when match found in `plan_collections`
- Returns `true` when match found in `cache_plans_by_language` (no `plan_collections` match)
- Returns `false` when no match in either table
- Short-circuits after `plan_collections` hit (does not query second table)

---

## Reduction profile

| Metric | Before | After |
|---|---|---|
| Vercel function invocations per user | 3 | 1 (3×) |
| Postgres queries per user | up to 6 | up to 2 (3×) |
| CDN s-maxage | 3600s (1h) | 86400s (24h) |
| Recurring daily campaigns (same plan IDs) | cache miss every hour | cache hit all day |
| Effective reduction (recurring campaigns) | baseline | **10x+** |
