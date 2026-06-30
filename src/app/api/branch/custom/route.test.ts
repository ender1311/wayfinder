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
  return new NextRequest("http://localhost:3000/api/branch/custom", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const context = { params: Promise.resolve({}) };
const originalBranchKey = process.env.BRANCH_KEY;
const originalFetch = globalThis.fetch;

describe("POST /api/branch/custom", () => {
  beforeEach(() => {
    mock.clearAllMocks();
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

  test("rejects non-HTTPS URLs before calling Branch", async () => {
    const fetchMock = mock(async () =>
      Response.json({ url: "https://wayfinder.sc.link/abc" }),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const { POST } = await import("./route");
    const response = await POST(
      makeRequest({ url: "http://example.com/page", campaign: "test" }),
      context,
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toContain("HTTPS");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("rejects missing campaign", async () => {
    const fetchMock = mock(async () =>
      Response.json({ url: "https://wayfinder.sc.link/abc" }),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const { POST } = await import("./route");
    const response = await POST(
      makeRequest({ url: "https://example.com/page" }),
      context,
    );

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("creates Branch link with per-platform URLs", async () => {
    let capturedBody: Record<string, unknown> | null = null;
    const fetchMock = mock(async (_url: string, opts?: RequestInit) => {
      capturedBody = JSON.parse(opts?.body as string) as Record<string, unknown>;
      return Response.json({ url: "https://wayfinder.sc.link/abc" });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const { POST } = await import("./route");
    const response = await POST(
      makeRequest({
        url: "https://example.com/page",
        iosUrl: "https://apps.apple.com/app/id123",
        androidUrl: "https://play.google.com/store/apps/details?id=com.example",
        campaign: "test-campaign",
        channel: "social",
      }),
      context,
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.url).toBe("https://wayfinder.sc.link/abc");
    expect((capturedBody as unknown as Record<string, unknown>).data).toMatchObject({
      $desktop_url: "https://example.com/page",
      $ios_url: "https://apps.apple.com/app/id123",
      $android_url: "https://play.google.com/store/apps/details?id=com.example",
    });
  });

  test("creates Branch link without optional platform URLs", async () => {
    let capturedBody: Record<string, unknown> | null = null;
    const fetchMock = mock(async (_url: string, opts?: RequestInit) => {
      capturedBody = JSON.parse(opts?.body as string) as Record<string, unknown>;
      return Response.json({ url: "https://wayfinder.sc.link/xyz" });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const { POST } = await import("./route");
    const response = await POST(
      makeRequest({ url: "https://example.com/page", campaign: "test-campaign" }),
      context,
    );

    expect(response.status).toBe(200);
    const data = (capturedBody as unknown as Record<string, unknown>).data as Record<string, unknown>;
    expect(data["$desktop_url"]).toBe("https://example.com/page");
    expect(data["$ios_url"]).toBeUndefined();
    expect(data["$android_url"]).toBeUndefined();
  });

  test("returns Branch error status when Branch API responds non-ok", async () => {
    const fetchMock = mock(async () =>
      Response.json(
        { error: { message: "Invalid branch_key" } },
        { status: 422 },
      ),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const { POST } = await import("./route");
    const response = await POST(
      makeRequest({ url: "https://example.com/page", campaign: "test-campaign" }),
      context,
    );
    const body = await response.json();

    expect(response.status).toBe(422);
    expect(body.error).toBe("Invalid branch_key");
  });

  test("returns 500 when fetch throws a network error", async () => {
    const fetchMock = mock(async () => {
      throw new Error("Network failure");
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const { POST } = await import("./route");
    const response = await POST(
      makeRequest({ url: "https://example.com/page", campaign: "test-campaign" }),
      context,
    );
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error).toBe("Network failure");
  });

  test("returns 500 when BRANCH_KEY env var is missing", async () => {
    const fetchMock = mock(async () =>
      Response.json({ url: "https://wayfinder.sc.link/abc" }),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    delete process.env.BRANCH_KEY;

    const { POST } = await import("./route");
    const response = await POST(
      makeRequest({ url: "https://example.com/page", campaign: "test-campaign" }),
      context,
    );
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error).toContain("Branch key");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("returns 500 when Branch API returns 200 but url field is absent", async () => {
    const fetchMock = mock(async () =>
      Response.json({ some_other_field: "value" }),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const { POST } = await import("./route");
    const response = await POST(
      makeRequest({ url: "https://example.com/page", campaign: "test-campaign" }),
      context,
    );
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error).toContain("URL");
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
      makeRequest({ url: "https://example.com/page", campaign: "test-campaign" }),
      context,
    );

    expect(response.status).toBe(200);
    expect(capturedInit?.signal).toBeInstanceOf(AbortSignal);
  });

  test("returns 200 with Branch URL even when expandBranchLink throws", async () => {
    const fetchMock = mock(async () =>
      Response.json({ url: "https://wayfinder.sc.link/abc" }),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    expandBranchLink.mockImplementation(async () => {
      throw new Error("expand failed");
    });

    const { POST } = await import("./route");
    const response = await POST(
      makeRequest({ url: "https://example.com/page", campaign: "test-campaign" }),
      context,
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.url).toBe("https://wayfinder.sc.link/abc");
    expect(body.branchLinkId).toBeNull();
  });
});
