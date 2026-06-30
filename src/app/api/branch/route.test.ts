import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { NextRequest } from "next/server";

const verifyAdminAuth = mock(async () => ({
  uid: "admin-1",
  email: "admin@youversion.com",
}));
const getSessionUser = mock(async () => ({
  uid: "user-1",
  email: "user@youversion.com",
}));
const expandBranchLink = mock(async () => ({ id: "branch-link-1" }));

mock.module("@/lib/server/admin-auth", () => ({
  verifyAdminAuth,
  getSessionUser,
}));

mock.module("@/lib/server/branch-service", () => ({
  BRANCH_FETCH_TIMEOUT_MS: 10_000,
  BranchApiError: class BranchApiError extends Error {
    constructor(
      public status: number,
      message: string,
      public payload?: unknown,
    ) {
      super(message);
      this.name = "BranchApiError";
    }
  },
  expandBranchLink,
}));

function makeRequest(body: unknown): NextRequest {
  return new NextRequest("http://localhost:3000/api/branch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const context = { params: Promise.resolve({}) };
const originalBranchKey = process.env.BRANCH_KEY;
const originalFetch = globalThis.fetch;

describe("POST /api/branch", () => {
  beforeEach(() => {
    mock.restore();
    process.env.BRANCH_KEY = "key_live_test";
    verifyAdminAuth.mockImplementation(async () => ({
      uid: "admin-1",
      email: "admin@youversion.com",
    }));
    getSessionUser.mockImplementation(async () => ({
      uid: "user-1",
      email: "user@youversion.com",
    }));
    expandBranchLink.mockImplementation(async () => ({ id: "branch-link-1" }));
  });

  afterEach(() => {
    process.env.BRANCH_KEY = originalBranchKey;
    globalThis.fetch = originalFetch;
    mock.clearAllMocks();
  });

  test("rejects non-allowlisted fallback URLs before calling Branch", async () => {
    const fetchMock = mock(async () =>
      Response.json({ url: "https://wayfinder.sc.link/abc" }),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const { POST } = await import("./route");
    const response = await POST(
      makeRequest({
        fallbackUrl: "https://example.com/reading-plans/81",
        campaign: "test-campaign",
      }),
      context,
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toContain("approved");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("passes an AbortSignal to the Branch fetch so hung requests time out", async () => {
    let capturedInit: RequestInit | undefined;
    const fetchMock = mock(async (_url: string, init?: RequestInit) => {
      capturedInit = init;
      return Response.json({ url: "https://youversion.app.link/abc" });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const { POST } = await import("./route");
    const response = await POST(
      makeRequest({
        fallbackUrl: "https://www.bible.com/reading-plans/81",
        campaign: "test-campaign",
      }),
      context,
    );

    expect(response.status).toBe(200);
    expect(capturedInit?.signal).toBeInstanceOf(AbortSignal);
  });
});
