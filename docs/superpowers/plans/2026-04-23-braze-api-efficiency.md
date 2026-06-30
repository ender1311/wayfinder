# Braze API Efficiency Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace 3 separate Braze `connected_content` calls per user with a single batch endpoint, reducing Vercel function invocations and DB queries by 3× immediately, and up to 10×+ for recurring campaigns via a longer CDN cache TTL.

**Architecture:** New `GET /api/braze/plans/[planId]/in-any-set?ids=680,621,872` route returns `{"exists": true/false}`. A new `hasPlanInAnySet(planId, setIds[])` function checks both DB tables in 2 queries (vs. the current 6). Cache profile is `semi-static` (s-maxage=86400) instead of `database-lookup` (s-maxage=3600) since plan membership is stable.

**Tech Stack:** Next.js 15 App Router, postgres.js tagged template literals, Zod, bun:test

---

## File Map

| Action | File |
|--------|------|
| Create | `src/app/api/braze/plans/[planId]/in-any-set/route.ts` |
| Create | `src/app/api/braze/plans/[planId]/in-any-set/route.test.ts` |
| Create | `src/lib/server/plan-collections.test.ts` |
| Modify | `src/lib/server/plan-collections.ts` — add `hasPlanInAnySet` |
| Modify | `src/lib/validation/schemas.ts` — add `inAnySetQuerySchema` |

---

## Task 1: Add `hasPlanInAnySet` to plan-collections.ts

**Files:**
- Create: `src/lib/server/plan-collections.test.ts`
- Modify: `src/lib/server/plan-collections.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/lib/server/plan-collections.test.ts`:

```typescript
import { beforeEach, describe, expect, mock, test } from "bun:test";

const mockTaggedFn = mock();
const mockGetSql = mock(() => mockTaggedFn);

mock.module("@/lib/server/postgres", () => ({
  getSql: mockGetSql,
}));

describe("hasPlanInAnySet", () => {
  beforeEach(() => {
    mock.clearAllMocks();
    mockGetSql.mockImplementation(() => mockTaggedFn);
  });

  test("returns true when plan is found in plan_collections", async () => {
    mockTaggedFn.mockResolvedValueOnce([{ exists: true }]);

    const { hasPlanInAnySet } = await import("./plan-collections");
    const result = await hasPlanInAnySet("46440", ["680", "621", "872"]);

    expect(result).toBe(true);
    expect(mockTaggedFn).toHaveBeenCalledTimes(1);
  });

  test("returns true when plan is found in cache_plans_by_language but not plan_collections", async () => {
    mockTaggedFn
      .mockResolvedValueOnce([{ exists: false }])
      .mockResolvedValueOnce([{ exists: true }]);

    const { hasPlanInAnySet } = await import("./plan-collections");
    const result = await hasPlanInAnySet("46440", ["680", "621", "872"]);

    expect(result).toBe(true);
    expect(mockTaggedFn).toHaveBeenCalledTimes(2);
  });

  test("returns false when plan is not in either table", async () => {
    mockTaggedFn
      .mockResolvedValueOnce([{ exists: false }])
      .mockResolvedValueOnce([{ exists: false }]);

    const { hasPlanInAnySet } = await import("./plan-collections");
    const result = await hasPlanInAnySet("46440", ["680", "621", "872"]);

    expect(result).toBe(false);
    expect(mockTaggedFn).toHaveBeenCalledTimes(2);
  });

  test("short-circuits after plan_collections match — does not query cache table", async () => {
    mockTaggedFn.mockResolvedValueOnce([{ exists: true }]);

    const { hasPlanInAnySet } = await import("./plan-collections");
    await hasPlanInAnySet("46440", ["680"]);

    expect(mockTaggedFn).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
bun test src/lib/server/plan-collections.test.ts
```

Expected: FAIL — `hasPlanInAnySet is not a function` (or similar import error)

- [ ] **Step 3: Add `hasPlanInAnySet` to plan-collections.ts**

Append the following export to the bottom of `src/lib/server/plan-collections.ts` (after the existing `hasPlanInSet` function):

```typescript
export async function hasPlanInAnySet(
  planId: string,
  setIds: string[],
): Promise<boolean> {
  // Check manual mappings first — single query across all requested sets
  const directRows = await getSql()<{ exists: boolean }[]>`
    SELECT EXISTS (
      SELECT 1
      FROM plan_collections
      WHERE plan_id = ${planId} AND set_id = ANY(${setIds})
    ) AS exists
  `;
  if (Boolean(directRows[0]?.exists)) return true;

  // Check YouVersion API cache — single query across all requested sets
  const cachedRows = await getSql()<{ exists: boolean }[]>`
    SELECT EXISTS (
      SELECT 1
      FROM cache_plans_by_language
      WHERE set_id = ANY(${setIds})
        AND jsonb_typeof(plans) = 'array'
        AND plans @> ${JSON.stringify([{ id: planId }])}::jsonb
    ) AS exists
  `;
  return Boolean(cachedRows[0]?.exists);
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
bun test src/lib/server/plan-collections.test.ts
```

Expected: PASS — 4 tests passing

- [ ] **Step 5: Commit**

```bash
git add src/lib/server/plan-collections.ts src/lib/server/plan-collections.test.ts
git commit -m "feat(plan-collections): add hasPlanInAnySet for batch set membership check"
```

---

## Task 2: Add schema + create the route

**Files:**
- Modify: `src/lib/validation/schemas.ts`
- Create: `src/app/api/braze/plans/[planId]/in-any-set/route.test.ts`
- Create: `src/app/api/braze/plans/[planId]/in-any-set/route.ts`

- [ ] **Step 1: Write the failing route tests**

Create `src/app/api/braze/plans/[planId]/in-any-set/route.test.ts`:

```typescript
import { beforeEach, describe, expect, mock, test } from "bun:test";

const hasPlanInAnySet = mock(async () => true);

mock.module("@/lib/server/plan-collections", () => ({
  hasPlanInAnySet,
}));

describe("GET /api/braze/plans/[planId]/in-any-set", () => {
  beforeEach(() => {
    mock.clearAllMocks();
    hasPlanInAnySet.mockImplementation(async () => true);
  });

  test("does not export ISR route config", async () => {
    const routeModule = await import("./route");

    expect("dynamic" in routeModule).toBe(false);
    expect("revalidate" in routeModule).toBe(false);
  });

  test("returns { exists: true } with semi-static CDN cache headers", async () => {
    const { GET } = await import("./route");

    const response = await GET(
      new Request("http://localhost/api/test?ids=680,621,872"),
      { params: Promise.resolve({ planId: "46440" }) },
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ exists: true });
    expect(hasPlanInAnySet).toHaveBeenCalledWith("46440", ["680", "621", "872"]);
    expect(response.headers.get("Cache-Control")).toBe(
      "public, max-age=0, must-revalidate",
    );
    expect(response.headers.get("CDN-Cache-Control")).toBe(
      "public, s-maxage=86400, stale-while-revalidate=604800",
    );
    expect(response.headers.get("Vercel-CDN-Cache-Control")).toBe(
      "public, s-maxage=86400, stale-while-revalidate=604800",
    );
    expect(response.headers.get("X-Wayfinder-Cache-Profile")).toBe(
      "semi-static",
    );
  });

  test("returns { exists: false } when no set matches", async () => {
    hasPlanInAnySet.mockImplementationOnce(async () => false);

    const { GET } = await import("./route");

    const response = await GET(
      new Request("http://localhost/api/test?ids=680"),
      { params: Promise.resolve({ planId: "46440" }) },
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ exists: false });
  });

  test("trims whitespace from individual set IDs", async () => {
    const { GET } = await import("./route");

    await GET(
      new Request("http://localhost/api/test?ids=680, 621 , 872"),
      { params: Promise.resolve({ planId: "46440" }) },
    );

    expect(hasPlanInAnySet).toHaveBeenCalledWith("46440", ["680", "621", "872"]);
  });

  test("returns 400 when ids param is missing", async () => {
    const { GET } = await import("./route");

    const response = await GET(
      new Request("http://localhost/api/test"),
      { params: Promise.resolve({ planId: "46440" }) },
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "ids query param must be a comma-separated list of 1–20 set IDs.",
    });
    expect(response.headers.get("Cache-Control")).toBe("private, no-store, max-age=0");
  });

  test("returns 400 when ids param is empty string", async () => {
    const { GET } = await import("./route");

    const response = await GET(
      new Request("http://localhost/api/test?ids="),
      { params: Promise.resolve({ planId: "46440" }) },
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "ids query param must be a comma-separated list of 1–20 set IDs.",
    });
  });

  test("returns 400 when more than 20 set IDs are provided", async () => {
    const ids = Array.from({ length: 21 }, (_, i) => String(i + 1)).join(",");
    const { GET } = await import("./route");

    const response = await GET(
      new Request(`http://localhost/api/test?ids=${ids}`),
      { params: Promise.resolve({ planId: "46440" }) },
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "ids query param must be a comma-separated list of 1–20 set IDs.",
    });
  });

  test("returns 500 on DB error with no-cache headers", async () => {
    hasPlanInAnySet.mockImplementationOnce(async () => {
      throw new Error("DB connection lost");
    });

    const { GET } = await import("./route");

    const response = await GET(
      new Request("http://localhost/api/test?ids=680"),
      { params: Promise.resolve({ planId: "46440" }) },
    );

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: "DB connection lost" });
    expect(response.headers.get("Cache-Control")).toBe("private, no-store, max-age=0");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
bun test src/app/api/braze/plans/\\[planId\\]/in-any-set/route.test.ts
```

Expected: FAIL — module not found for `./route`

- [ ] **Step 3: Add `inAnySetQuerySchema` to schemas.ts**

Append to the bottom of `src/lib/validation/schemas.ts`:

```typescript
// /api/braze/plans/[planId]/in-any-set GET
export const inAnySetQuerySchema = z.object({
  ids: z
    .string()
    .transform((val) => val.split(",").map((id) => id.trim()).filter(Boolean))
    .pipe(z.array(z.string().min(1)).min(1).max(20)),
});
```

- [ ] **Step 4: Create the route handler**

Create `src/app/api/braze/plans/[planId]/in-any-set/route.ts`:

```typescript
import { NextResponse } from "next/server";
import { hasPlanInAnySet } from "@/lib/server/plan-collections";
import {
  noCacheHeaders,
  vercelCdnCacheHeaders,
} from "@/lib/server/cache-headers";
import { inAnySetQuerySchema } from "@/lib/validation/schemas";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ planId: string }> },
) {
  const { planId } = await params;

  if (!planId) {
    return NextResponse.json(
      { error: "Plan ID is required." },
      { status: 400, headers: noCacheHeaders() },
    );
  }

  const { searchParams } = new URL(request.url);
  const parsed = inAnySetQuerySchema.safeParse({
    ids: searchParams.get("ids") ?? "",
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "ids query param must be a comma-separated list of 1–20 set IDs." },
      { status: 400, headers: noCacheHeaders() },
    );
  }

  try {
    const exists = await hasPlanInAnySet(planId, parsed.data.ids);
    return NextResponse.json(
      { exists },
      { headers: vercelCdnCacheHeaders("semi-static") },
    );
  } catch (error) {
    console.error("[in-any-set] lookup failed", { planId, setIds: parsed.data.ids, error });
    const message =
      error instanceof Error ? error.message : "Failed to check membership.";
    return NextResponse.json(
      { error: message },
      { status: 500, headers: noCacheHeaders() },
    );
  }
}
```

- [ ] **Step 5: Run tests to verify they pass**

```bash
bun test src/app/api/braze/plans/\\[planId\\]/in-any-set/route.test.ts
```

Expected: PASS — 8 tests passing

- [ ] **Step 6: Commit**

```bash
git add src/lib/validation/schemas.ts \
        src/app/api/braze/plans/\\[planId\\]/in-any-set/route.ts \
        src/app/api/braze/plans/\\[planId\\]/in-any-set/route.test.ts
git commit -m "feat(braze): add in-any-set endpoint with semi-static CDN caching"
```

---

## Task 3: Full quality gate

- [ ] **Step 1: Run the full test suite**

```bash
bun run test
```

Expected: all tests pass

- [ ] **Step 2: Run typecheck**

```bash
bun run typecheck
```

Expected: no errors

- [ ] **Step 3: Run lint**

```bash
bun run lint
```

Expected: no errors

- [ ] **Step 4: Run build**

```bash
bun run build
```

Expected: build succeeds with no type errors

---

## Updated Braze template (for reference — not a code change in this repo)

After deploying, update the Braze Liquid block from 3 calls to 1:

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
