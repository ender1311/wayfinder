import { afterEach, describe, expect, test } from "bun:test";
import { fetchList, mutateList, readListResponse } from "./resource-client";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("readListResponse", () => {
  test("returns the keyed array on an ok response", async () => {
    const response = jsonResponse({ versions: [{ id: "1", name: "KJV" }] });
    const result = await readListResponse<{ id: string; name: string }>(
      response,
      "versions",
      "Versions request failed",
    );
    expect(result).toEqual([{ id: "1", name: "KJV" }]);
  });

  test("returns an empty array when the key is absent on an ok response", async () => {
    const response = jsonResponse({});
    const result = await readListResponse(response, "versions", "fallback");
    expect(result).toEqual([]);
  });

  test("returns an empty array when an ok response body is not JSON", async () => {
    const response = new Response("not json", { status: 200 });
    const result = await readListResponse(response, "versions", "fallback");
    expect(result).toEqual([]);
  });

  test("throws the server error message on a non-ok response", async () => {
    const response = jsonResponse({ error: "Boom" }, 500);
    await expect(
      readListResponse(response, "versions", "fallback"),
    ).rejects.toThrow("Boom");
  });

  test("throws the fallback message when a non-ok response has no error field", async () => {
    const response = jsonResponse({}, 500);
    await expect(
      readListResponse(response, "versions", "Versions request failed"),
    ).rejects.toThrow("Versions request failed");
  });
});

describe("fetchList", () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  test("fetches the url with no-store cache and returns the keyed list", async () => {
    let calledUrl = "";
    let calledInit: RequestInit | undefined;
    globalThis.fetch = (async (url: string, init?: RequestInit) => {
      calledUrl = url;
      calledInit = init;
      return jsonResponse({ collections: [{ id: 7 }] });
    }) as typeof fetch;

    const result = await fetchList(
      "/api/user/collections",
      "collections",
      "Collections request failed",
    );

    expect(calledUrl).toBe("/api/user/collections");
    expect(calledInit?.cache).toBe("no-store");
    expect(result).toEqual([{ id: 7 }]);
  });
});

describe("mutateList", () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  test("sends a JSON body with the given method and returns the keyed list", async () => {
    let calledInit: RequestInit | undefined;
    globalThis.fetch = (async (_url: string, init?: RequestInit) => {
      calledInit = init;
      return jsonResponse({ versions: [{ id: "9", name: "ESV" }] });
    }) as typeof fetch;

    const result = await mutateList(
      "/api/user/versions",
      "POST",
      { id: "9", name: "ESV" },
      "versions",
      "Versions request failed",
    );

    expect(calledInit?.method).toBe("POST");
    expect(calledInit?.headers).toEqual({ "Content-Type": "application/json" });
    expect(calledInit?.body).toBe(JSON.stringify({ id: "9", name: "ESV" }));
    expect(result).toEqual([{ id: "9", name: "ESV" }]);
  });
});
