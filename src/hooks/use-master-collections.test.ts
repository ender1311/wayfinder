import { afterEach, describe, expect, it, mock } from "bun:test";
import { fetchMasterCollections } from "@/hooks/use-master-collections";

const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
});

describe("fetchMasterCollections", () => {
  it("requests the master collections endpoint and returns the collections array", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    global.fetch = mock(async (url: string, init?: RequestInit) => {
      calls.push({ url, init });
      return new Response(
        JSON.stringify({
          collections: [
            { id: 2, slug: "prayer", title: "Prayer", category: "topics" },
          ],
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    const result = await fetchMasterCollections();

    expect(calls[0].url).toBe("/api/master-collections");
    expect(result).toEqual([
      { id: 2, slug: "prayer", title: "Prayer", category: "topics" },
    ]);
  });

  it("throws with the server-provided error message on a failed response", async () => {
    global.fetch = mock(async () => {
      return new Response(JSON.stringify({ error: "boom" }), { status: 500 });
    }) as unknown as typeof fetch;

    await expect(fetchMasterCollections()).rejects.toThrow("boom");
  });
});
