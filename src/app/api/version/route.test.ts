import { afterEach, describe, expect, mock, test } from "bun:test";
import { NextRequest } from "next/server";

const originalFetch = globalThis.fetch;

function makeRequest(id?: string): NextRequest {
  const url = id
    ? `http://localhost:3000/api/version?id=${id}`
    : "http://localhost:3000/api/version";
  return new NextRequest(url, { method: "GET" });
}

function htmlWithAbbreviation(abbr: string): string {
  return `<html><head><title>John 3:16 (${abbr})</title></head><body></body></html>`;
}

describe("GET /api/version", () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
    mock.restore();
  });

  test("missing id → 400", async () => {
    const { GET } = await import("./route");
    const res = await GET(makeRequest());
    expect(res.status).toBe(400);
  });

  test("valid version → 200 with abbreviation", async () => {
    globalThis.fetch = mock(async () =>
      new Response(htmlWithAbbreviation("NIV"), { status: 200 }),
    ) as unknown as typeof fetch;

    const { GET } = await import("./route");
    const res = await GET(makeRequest("111"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.valid).toBe(true);
    expect(body.name).toBe("NIV");
  });

  test("genuine upstream 404 → cacheable negative result", async () => {
    globalThis.fetch = mock(async () =>
      new Response("not found", { status: 404 }),
    ) as unknown as typeof fetch;

    const { GET } = await import("./route");
    const res = await GET(makeRequest("999999"));
    const body = await res.json();

    expect(res.status).toBe(404);
    expect(body.valid).toBe(false);
    // A genuine not-found is safe to cache.
    expect(res.headers.get("Cache-Control")).toContain("s-maxage");
  });

  test("transient upstream 5xx → NOT cached long-term", async () => {
    globalThis.fetch = mock(async () =>
      new Response("upstream error", { status: 503 }),
    ) as unknown as typeof fetch;

    const { GET } = await import("./route");
    const res = await GET(makeRequest("111"));
    const body = await res.json();

    expect(body.valid).toBe(false);
    // A transient 5xx must not poison the CDN with a 24h negative cache.
    const cacheControl = res.headers.get("Cache-Control") ?? "";
    expect(cacheControl).not.toContain("s-maxage");
    expect(cacheControl).toContain("no-store");
  });

  test("200 with no extractable abbreviation → not a confirmed valid version, not cached", async () => {
    // A soft-404 or unexpected page shape: upstream returns 200 but contains
    // no abbreviation anywhere. We cannot confirm the version is real, so we
    // must not fabricate a name + report valid:true, and must not cache it.
    globalThis.fetch = mock(async () =>
      new Response("<html><head><title>YouVersion</title></head><body></body></html>", {
        status: 200,
      }),
    ) as unknown as typeof fetch;

    const { GET } = await import("./route");
    const res = await GET(makeRequest("111"));
    const body = await res.json();

    expect(body.valid).toBe(false);
    const cacheControl = res.headers.get("Cache-Control") ?? "";
    expect(cacheControl).not.toContain("s-maxage");
    expect(cacheControl).toContain("no-store");
  });

  test("fetch passes an AbortSignal timeout", async () => {
    let sawSignal = false;
    globalThis.fetch = mock(async (_url: unknown, init?: RequestInit) => {
      if (init?.signal) sawSignal = true;
      return new Response(htmlWithAbbreviation("ESV"), { status: 200 });
    }) as unknown as typeof fetch;

    const { GET } = await import("./route");
    await GET(makeRequest("59"));

    expect(sawSignal).toBe(true);
  });
});
