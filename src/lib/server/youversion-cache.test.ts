import { beforeEach, describe, expect, mock, test } from "bun:test";

const mockTaggedFn = mock() as ReturnType<typeof mock> & {
  json: (value: unknown) => unknown;
};
mockTaggedFn.json = (value: unknown) => value;
const mockGetSql = mock(() => mockTaggedFn);

mock.module("@/lib/server/postgres", () => ({
  getSql: mockGetSql,
}));

describe("YouVersionCache.setPlansForLanguages", () => {
  beforeEach(() => {
    mock.clearAllMocks();
    mockGetSql.mockImplementation(() => mockTaggedFn);
    mockTaggedFn.mockResolvedValue(undefined);
  });

  test("writes all languages in a single batched query", async () => {
    const { YouVersionCache } = await import("./youversion-cache");
    const cache = new YouVersionCache();

    await cache.setPlansForLanguages("680", {
      en: [{ id: "1", rating: 5, url: "u1" }],
      es: [{ id: "2", rating: 4, url: "u2" }],
      fr: [{ id: "3", rating: 3, url: "u3" }],
    });

    // One column-helper fragment + one tagged-template execution. Must NOT
    // scale with the number of languages (the old loop did one query each).
    expect(mockTaggedFn.mock.calls.length).toBeLessThanOrEqual(2);
  });

  test("empty input issues no query", async () => {
    const { YouVersionCache } = await import("./youversion-cache");
    const cache = new YouVersionCache();

    await cache.setPlansForLanguages("680", {});

    expect(mockTaggedFn).not.toHaveBeenCalled();
  });
});

describe("YouVersionCache.getConfiguration", () => {
  beforeEach(() => {
    mock.clearAllMocks();
    mockGetSql.mockImplementation(() => mockTaggedFn);
  });

  test("returns the cached non-empty language tags", async () => {
    mockTaggedFn.mockResolvedValue([
      { languageTags: ["en", "es"], cachedAt: Date.now() },
    ]);
    const { YouVersionCache } = await import("./youversion-cache");
    const cache = new YouVersionCache();

    const result = await cache.getConfiguration();

    expect(result).toEqual(["en", "es"]);
  });

  // An empty array is a poisoned cache entry (the API returned nothing). Treat
  // it as a miss so callers re-fetch instead of serving an empty language list.
  test("treats an empty cached array as a miss", async () => {
    mockTaggedFn.mockResolvedValue([{ languageTags: [], cachedAt: Date.now() }]);
    const { YouVersionCache } = await import("./youversion-cache");
    const cache = new YouVersionCache();

    const result = await cache.getConfiguration();

    expect(result).toBeNull();
  });
});

describe("YouVersionCache.setConfiguration", () => {
  beforeEach(() => {
    mock.clearAllMocks();
    mockGetSql.mockImplementation(() => mockTaggedFn);
    mockTaggedFn.mockResolvedValue(undefined);
  });

  test("writes non-empty language tags", async () => {
    const { YouVersionCache } = await import("./youversion-cache");
    const cache = new YouVersionCache();

    await cache.setConfiguration(["en", "es"]);

    expect(mockTaggedFn).toHaveBeenCalled();
  });

  // Never persist an empty language list — caching it would serve an empty
  // dropdown for the full TTL after a transient API failure.
  test("refuses to write an empty array", async () => {
    const { YouVersionCache } = await import("./youversion-cache");
    const cache = new YouVersionCache();

    await cache.setConfiguration([]);

    expect(mockTaggedFn).not.toHaveBeenCalled();
  });
});

describe("YouVersionCache.getCollectionMetadata", () => {
  beforeEach(() => {
    mock.clearAllMocks();
    mockGetSql.mockImplementation(() => mockTaggedFn);
  });

  test("returns data when collections map is non-empty", async () => {
    mockTaggedFn.mockResolvedValue([
      {
        setId: "123",
        slug: "prayer",
        collections: { en: [42] },
        cachedAt: Date.now(),
      },
    ]);
    const { YouVersionCache } = await import("./youversion-cache");
    const cache = new YouVersionCache();

    const result = await cache.getCollectionMetadata("123");

    expect(result).not.toBeNull();
    expect(result?.slug).toBe("prayer");
    expect(result?.collections).toEqual({ en: [42] });
  });

  // Bug H2 regression: an empty collections map is a poisoned entry written
  // during a transient upstream outage. Treat it as a miss so callers re-fetch
  // instead of serving zero plans for up to 30 days.
  test("treats an empty collections map as a miss (poisoned entry)", async () => {
    mockTaggedFn.mockResolvedValue([
      {
        setId: "123",
        slug: "prayer",
        collections: {},
        cachedAt: Date.now(),
      },
    ]);
    const { YouVersionCache } = await import("./youversion-cache");
    const cache = new YouVersionCache();

    const result = await cache.getCollectionMetadata("123");

    expect(result).toBeNull();
  });

  test("returns null when no row is found", async () => {
    mockTaggedFn.mockResolvedValue([]);
    const { YouVersionCache } = await import("./youversion-cache");
    const cache = new YouVersionCache();

    const result = await cache.getCollectionMetadata("999");

    expect(result).toBeNull();
  });

  test("returns null when the entry is expired", async () => {
    const thirtyOneDaysAgo = Date.now() - 31 * 24 * 60 * 60 * 1000;
    mockTaggedFn.mockResolvedValue([
      {
        setId: "123",
        slug: "old-slug",
        collections: { en: [1] },
        cachedAt: thirtyOneDaysAgo,
      },
    ]);
    const { YouVersionCache } = await import("./youversion-cache");
    const cache = new YouVersionCache();

    const result = await cache.getCollectionMetadata("123");

    expect(result).toBeNull();
  });
});

describe("YouVersionCache.getPlanDetails", () => {
  beforeEach(() => {
    mock.clearAllMocks();
    mockGetSql.mockImplementation(() => mockTaggedFn);
  });

  test("empty input issues no query and returns empty map", async () => {
    const { YouVersionCache } = await import("./youversion-cache");
    const cache = new YouVersionCache();

    const result = await cache.getPlanDetails([]);

    expect(result).toEqual({});
    expect(mockTaggedFn).not.toHaveBeenCalled();
  });

  test("returns non-expired entries keyed by plan id", async () => {
    mockTaggedFn.mockResolvedValue([
      {
        planId: "1",
        publisher: "Life.Church",
        totalDays: 7,
        cachedAt: Date.now(),
      },
      { planId: "2", publisher: null, totalDays: null, cachedAt: Date.now() },
    ]);
    const { YouVersionCache } = await import("./youversion-cache");
    const cache = new YouVersionCache();

    const result = await cache.getPlanDetails(["1", "2"]);

    expect(result).toEqual({
      "1": { publisher: "Life.Church", totalDays: 7 },
      "2": { publisher: null, totalDays: null },
    });
  });

  test("filters out expired entries", async () => {
    const thirtyOneDaysAgo = Date.now() - 31 * 24 * 60 * 60 * 1000;
    mockTaggedFn.mockResolvedValue([
      {
        planId: "stale",
        publisher: "x",
        totalDays: 3,
        cachedAt: thirtyOneDaysAgo,
      },
      {
        planId: "fresh",
        publisher: "y",
        totalDays: 5,
        cachedAt: Date.now(),
      },
    ]);
    const { YouVersionCache } = await import("./youversion-cache");
    const cache = new YouVersionCache();

    const result = await cache.getPlanDetails(["stale", "fresh"]);

    expect(result).toEqual({ fresh: { publisher: "y", totalDays: 5 } });
  });

  // Regression: postgres returns BIGINT (cached_at) as a JS string. Expiry math
  // must coerce it to a number; otherwise `string + number` concatenates and the
  // entry is treated as never-expiring.
  test("treats string cachedAt (postgres BIGINT) as a number for expiry", async () => {
    const thirtyOneDaysAgo = String(Date.now() - 31 * 24 * 60 * 60 * 1000);
    mockTaggedFn.mockResolvedValue([
      {
        planId: "stale",
        publisher: "x",
        totalDays: 3,
        cachedAt: thirtyOneDaysAgo,
      },
      {
        planId: "fresh",
        publisher: "y",
        totalDays: 5,
        cachedAt: String(Date.now()),
      },
    ]);
    const { YouVersionCache } = await import("./youversion-cache");
    const cache = new YouVersionCache();

    const result = await cache.getPlanDetails(["stale", "fresh"]);

    expect(result).toEqual({ fresh: { publisher: "y", totalDays: 5 } });
  });
});

describe("YouVersionCache.setPlanDetails", () => {
  beforeEach(() => {
    mock.clearAllMocks();
    mockGetSql.mockImplementation(() => mockTaggedFn);
    mockTaggedFn.mockResolvedValue(undefined);
  });

  test("empty input issues no query", async () => {
    const { YouVersionCache } = await import("./youversion-cache");
    const cache = new YouVersionCache();

    await cache.setPlanDetails([]);

    expect(mockTaggedFn).not.toHaveBeenCalled();
  });

  test("writes all entries in a single batched query", async () => {
    const { YouVersionCache } = await import("./youversion-cache");
    const cache = new YouVersionCache();

    await cache.setPlanDetails([
      { planId: "1", publisher: "a", totalDays: 7 },
      { planId: "2", publisher: null, totalDays: null },
      { planId: "3", publisher: "c", totalDays: 21 },
    ]);

    // One column-helper fragment + one tagged-template execution. Must NOT
    // scale with the number of plans.
    expect(mockTaggedFn.mock.calls.length).toBeLessThanOrEqual(2);
  });

  test("dedups duplicate plan ids within the batch (last wins)", async () => {
    const { YouVersionCache } = await import("./youversion-cache");
    const cache = new YouVersionCache();

    await cache.setPlanDetails([
      { planId: "dup", publisher: "first", totalDays: 1 },
      { planId: "dup", publisher: "second", totalDays: 2 },
    ]);

    // Find the column-helper call: sql(rows, "plan_id", ...). Its first arg is
    // the row array — it must contain one deduped row, last value winning.
    const helperCall = mockTaggedFn.mock.calls.find(
      (call) => Array.isArray(call[0]) && call[1] === "plan_id",
    );
    expect(helperCall).toBeDefined();
    const rows = helperCall![0] as Array<{
      plan_id: string;
      publisher: string | null;
      total_days: number | null;
    }>;
    expect(rows).toHaveLength(1);
    expect(rows[0].publisher).toBe("second");
    expect(rows[0].total_days).toBe(2);
  });
});
