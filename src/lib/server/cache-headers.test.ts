import { describe, expect, test } from "bun:test";
import { noCacheError } from "./cache-headers";

describe("noCacheError", () => {
  test("returns the given status with the error message in the body", async () => {
    const response = noCacheError("Plan ID is required", 400);

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Plan ID is required",
    });
  });

  test("attaches no-cache headers so CDNs never cache failures", () => {
    const response = noCacheError("Failed to fetch plan details", 500);

    expect(response.headers.get("Cache-Control")).toBe(
      "private, no-store, max-age=0",
    );
  });
});
