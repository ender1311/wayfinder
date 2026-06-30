# Proposal: Replace Per-User Plan Membership Lookups with Per-Set Static Lists

**Date:** 2026-03-30

## The Problem

The `/api/braze/plans/[planId]/sets/[setId]` route is consuming **~487K function invocations per 12 hours** on Vercel. It's the highest-cost route in the project by a wide margin.

### Why it's so expensive

Each Braze campaign send triggers one Connected Content HTTP request **per user**. The current endpoint checks "is plan X in set Y?" — where `planId` is unique per user and `setId` is fixed per campaign:

```
GET /api/braze/plans/46440/sets/2   → { "exists": true }
GET /api/braze/plans/12301/sets/2   → { "exists": false }
GET /api/braze/plans/8877/sets/2    → { "exists": true }
... repeated ~487K times per 12 hours
```

Each unique `planId/setId` URL is a separate function invocation that hits PostgreSQL twice (manual mappings table + JSONB cache table). With ~175K unique combinations, CDN caching and ISR both fail to help — the cardinality is too high to warm the cache effectively.

### What the endpoint actually returns

A single boolean: `{ "exists": true }` or `{ "exists": false }`.

The underlying data (which plans belong to which collection sets) almost never changes.

## The Solution

**Flip the lookup.** Instead of Braze asking "is this one plan in this set?" 487K times, serve "here are ALL plans in this set" once. Braze caches it and checks membership locally in Liquid.

### Why this works

There are only **31 collection sets** in the system. The set data rarely changes. By serving per-set plan lists instead of per-plan-per-set booleans, we go from 487K unique URLs to 31.

| Metric | Current | Proposed |
|--------|---------|----------|
| Unique URLs per campaign | ~175K (one per user's planId) | 31 (one per set) |
| Function invocations / 12hr | ~487K | ~31 at build time, 0 at runtime |
| DB queries / 12hr | ~487K | 0 (served from ISR cache) |
| Braze HTTP requests | 1 per user per campaign | 1 per set per 24hr (Braze caches) |

## New Endpoint

```
GET /api/braze/plans/membership/{setId}
```

Returns a flat list of all plan IDs that belong to the given set:

```json
{
  "set_id": "2",
  "plan_count": 847,
  "plans": ["100", "205", "310", "46440", ...]
}
```

### How it works

1. Queries both `plan_collections` (manual mappings) and `cache_plans_by_language` (YouVersion API cache) tables
2. Merges and deduplicates plan IDs across both sources
3. Uses `force-static` + `revalidate = 604800` (7-day ISR)
4. `generateStaticParams` pre-builds all 31 set pages at **build time** — zero runtime function invocations
5. Cache headers: `immutable-reference-weekly` (7-day CDN cache)

### Response size estimate

Average plan ID is ~5 characters. A set with 1,000 plans produces a ~10KB response. Well within Braze Connected Content's 1MB response limit.

## Braze Campaign Changes Required

### Current Connected Content pattern

```liquid
{% connected_content https://wayfinder.vercel.app/api/braze/plans/{{custom_attribute.${plan_day_last_plan_id}}}/sets/2 :save plan_set %}
{% if plan_set.exists == true %}
  ...show content for users whose plan is in this set...
{% endif %}
```

This makes **1 HTTP request per user** because the user's `plan_day_last_plan_id` is in the URL.

### New Connected Content pattern

```liquid
{% connected_content https://wayfinder.vercel.app/api/braze/plans/membership/2 :save set_membership :cache_max_age 86400 %}
{% if set_membership.plans contains {{custom_attribute.${plan_day_last_plan_id}}} %}
  ...show content for users whose plan is in this set...
{% endif %}
```

Key differences:
- The URL no longer contains the user's plan ID — it's the same for all users
- `:cache_max_age 86400` tells Braze to cache the response for 24 hours
- All users in the campaign share the same cached response
- The `contains` check happens in Liquid (Braze-side), not via HTTP

### For multi-set checks

If a campaign checks membership across multiple sets, each set is a separate Connected Content call — but each one is cached. 3 sets = 3 cached calls, not 3 x 487K.

## Pre-Seeding Script

A companion script ensures all 31 sets have complete cached data before deployment:

1. Iterates all set IDs from the `COLLECTION_PRESETS` config
2. For each set without cached data, fetches from YouVersion API (rate-limited)
3. Populates the `cache_plans_by_language` table
4. Can be run manually or as a Vercel Cron job

This guarantees the membership endpoint always has complete data when it's built.

## Migration Plan

1. **Build the new endpoint** — no breaking changes, additive only
2. **Deploy to production** — the 31 static pages are generated at build time
3. **Test the new endpoint** — verify responses are correct for known plan/set combos
4. **Update Braze campaigns** — swap Connected Content snippets one campaign at a time
5. **Monitor Vercel Functions dashboard** — old endpoint invocations should drop as campaigns are migrated
6. **Deprecate old endpoint** — once all campaigns are migrated, the old endpoint can be removed

## Risks and Considerations

### Braze Liquid `contains` behavior
- Liquid's `contains` operator checks array membership by value. Plan IDs should be strings in both the JSON response and the custom attribute for reliable matching.
- If `plan_day_last_plan_id` is stored as an integer in Braze, it may need to be cast to a string in the Liquid template via `| append: ""`.

### Cache freshness
- ISR revalidates every 7 days. If a plan is added to a set, it could take up to 7 days to appear in the membership response.
- Braze's `:cache_max_age 86400` adds another 24-hour layer.
- For time-sensitive campaigns, the endpoint could be manually revalidated via Vercel's on-demand ISR or by redeploying.

### Old endpoint during migration
- The old `/api/braze/plans/[planId]/sets/[setId]` endpoint continues to work unchanged during migration.
- No Braze campaigns break. This is purely additive until campaigns are switched over.

## Related Docs

- [Vercel Braze Delivery Costs](./vercel-braze-delivery-costs.md) — prior work on proxy exclusion and firewall rules for these routes
