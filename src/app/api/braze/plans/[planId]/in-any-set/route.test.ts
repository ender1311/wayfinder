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
    await expect(response.json()).resolves.toEqual({ error: "Failed to check membership." });
    expect(response.headers.get("Cache-Control")).toBe("private, no-store, max-age=0");
  });
});
