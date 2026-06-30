import { beforeEach, describe, expect, mock, test } from "bun:test";

const hasPlanInSet = mock(async () => true);
const findCollectionsByPlanId = mock(async () => []);

mock.module("@/lib/server/plan-collections", () => ({
  hasPlanInSet,
  findCollectionsByPlanId,
}));

describe("GET /api/braze/plans/[planId]/sets/[setId]", () => {
  beforeEach(() => {
    mock.clearAllMocks();
    hasPlanInSet.mockImplementation(async () => true);
  });

  test("does not export ISR route config", async () => {
    const routeModule = await import("./route");

    expect("dynamic" in routeModule).toBe(false);
    expect("revalidate" in routeModule).toBe(false);
  });

  test("returns the membership result with database lookup cache headers", async () => {
    const { GET } = await import("./route");

    const response = await GET(new Request("http://localhost/api/test"), {
      params: Promise.resolve({ planId: "46440", setId: "2" }),
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ exists: true });
    expect(hasPlanInSet).toHaveBeenCalledWith("46440", "2");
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
    hasPlanInSet.mockImplementationOnce(async () => {
      throw new Error("lookup failed");
    });

    const { GET } = await import("./route");
    const response = await GET(new Request("http://localhost/api/test"), {
      params: Promise.resolve({ planId: "46440", setId: "2" }),
    });

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: "Failed to check membership." });
    expect(response.headers.get("Cache-Control")).toBe("private, no-store, max-age=0");
  });
});
