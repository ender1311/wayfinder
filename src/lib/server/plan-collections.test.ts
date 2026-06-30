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

describe("bulkUpsertPlanCollectionMappings", () => {
  beforeEach(() => {
    mock.clearAllMocks();
    mockGetSql.mockImplementation(() => mockTaggedFn);
  });

  test("issues a single batched query regardless of row count", async () => {
    mockTaggedFn.mockResolvedValue(undefined);

    const { bulkUpsertPlanCollectionMappings } = await import(
      "./plan-collections"
    );
    await bulkUpsertPlanCollectionMappings([
      { plan_id: "1", set_id: "10", title: "a" },
      { plan_id: "2", set_id: "20", title: "b" },
      { plan_id: "3", set_id: "30", title: "c" },
      { plan_id: "4", set_id: "40", title: "d" },
    ]);

    // One column-helper fragment + one tagged-template execution. The point is
    // it must NOT scale with the number of rows (the old per-row loop did).
    expect(mockTaggedFn.mock.calls.length).toBeLessThanOrEqual(2);
  });

  test("empty input issues no query", async () => {
    const { bulkUpsertPlanCollectionMappings } = await import(
      "./plan-collections"
    );
    await bulkUpsertPlanCollectionMappings([]);

    expect(mockTaggedFn).not.toHaveBeenCalled();
  });
});

describe("createPlanCollectionMapping", () => {
  beforeEach(() => {
    mock.clearAllMocks();
    mockGetSql.mockImplementation(() => mockTaggedFn);
  });

  test("returns true when a new row is inserted", async () => {
    mockTaggedFn.mockResolvedValueOnce({ count: 1 });

    const { createPlanCollectionMapping } = await import("./plan-collections");
    const inserted = await createPlanCollectionMapping("p1", "s1", "title");

    expect(inserted).toBe(true);
  });

  test("returns false when the mapping already exists (atomic ON CONFLICT DO NOTHING)", async () => {
    // A concurrent insert means the row is already present; ON CONFLICT DO
    // NOTHING affects zero rows. This must be reported as a conflict, not a
    // thrown PK-violation, closing the check-then-insert race.
    mockTaggedFn.mockResolvedValueOnce({ count: 0 });

    const { createPlanCollectionMapping } = await import("./plan-collections");
    const inserted = await createPlanCollectionMapping("p1", "s1", "title");

    expect(inserted).toBe(false);
  });
});
