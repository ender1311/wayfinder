import { beforeEach, describe, expect, mock, test } from "bun:test";

const findCollectionsByPlanId = mock(async () => [
  { set_id: "2", title: "Prayer" },
]);
const hasPlanInSet = mock(async () => true);

mock.module("@/lib/server/plan-collections", () => ({
  findCollectionsByPlanId,
  hasPlanInSet,
}));

describe("GET /api/braze/plans/[planId]/collections", () => {
  beforeEach(() => {
    mock.clearAllMocks();
    findCollectionsByPlanId.mockImplementation(async () => [
      { set_id: "2", title: "Prayer" },
    ]);
  });

  test("does not export ISR route config", async () => {
    const routeModule = await import("./route");

    expect("dynamic" in routeModule).toBe(false);
    expect("revalidate" in routeModule).toBe(false);
  });

  test("returns collections with database lookup cache headers", async () => {
    const { GET } = await import("./route");

    const response = await GET(new Request("http://localhost/api/test"), {
      params: Promise.resolve({ planId: "46440" }),
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      plan_id: "46440",
      collections: [{ set_id: "2", title: "Prayer" }],
    });
    expect(findCollectionsByPlanId).toHaveBeenCalledWith("46440");
    expect(response.headers.get("Cache-Control")).toBe(
      "public, max-age=0, must-revalidate",
    );
    expect(response.headers.get("CDN-Cache-Control")).toBe(
      "public, s-maxage=3600, stale-while-revalidate=86400",
    );
    expect(response.headers.get("Vercel-CDN-Cache-Control")).toBe(
      "public, s-maxage=3600, stale-while-revalidate=86400",
    );
    expect(response.headers.get("X-Wayfinder-Cache-Profile")).toBe(
      "database-lookup",
    );
  });

  test("returns a generic error response when the lookup fails (no raw error leak)", async () => {
    findCollectionsByPlanId.mockImplementationOnce(async () => {
      throw new Error("collections failed");
    });

    const { GET } = await import("./route");
    const response = await GET(new Request("http://localhost/api/test"), {
      params: Promise.resolve({ planId: "46440" }),
    });

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Failed to fetch collections.",
    });
    expect(response.headers.get("Cache-Control")).toBe("private, no-store, max-age=0");
  });
});
