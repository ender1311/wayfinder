import { afterEach, describe, expect, mock, test } from "bun:test";
import {
  getCollectionsByLanguageCached,
  loadLanguageTags,
  processPlansForSet,
  processPlansForSetCached,
} from "./youversion-api";
import type { YouVersionCache } from "@/lib/server/youversion-cache";

const originalFetch = globalThis.fetch;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("fetchPlansForLanguage retry behavior (via processPlansForSet)", () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
    mock.restore();
  });

  test("a persistent upstream 5xx gives up after maxRetries instead of looping forever", async () => {
    let itemsCalls = 0;

    globalThis.fetch = mock(async (input: unknown) => {
      const url = String(input);

      // Language tag config: one language so exactly one collection is processed.
      if (url.includes("configuration.json")) {
        return jsonResponse({
          response: { data: { available_language_tags: ["en"] } },
        });
      }

      // Slug + collection id lookups.
      if (url.includes("collections/view.json")) {
        return jsonResponse({
          response: { data: { slug: "test-slug", id: "coll-1" } },
        });
      }

      // The plans endpoint always 5xx. A correct retry loop must STOP after
      // maxRetries. A buggy loop that never increments retryCount on a 5xx
      // would spin forever, so we provide a safety valve at call 8 that
      // returns 200 — only the buggy path can ever reach it.
      if (url.includes("collections/items.json")) {
        itemsCalls += 1;
        if (itemsCalls > 8) {
          return jsonResponse({ response: { data: { collections: [] } } });
        }
        return jsonResponse({ error: "upstream" }, 503);
      }

      throw new Error(`unexpected fetch: ${url}`);
    }) as unknown as typeof fetch;

    const result = await processPlansForSet(123, ["en"]);

    // maxRetries === 3: the loop must give up after exactly 3 attempts.
    expect(itemsCalls).toBe(3);
    expect(result.plans_by_language).toEqual({});
  });
});

// ── Bug M1 regression: empty-language plan results must be cached ─────────────
describe("processPlansForSetCached – empty-language cache persistence", () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
    mock.restore();
  });

  test("a language with zero plans is persisted to cache and treated as HIT on second call", async () => {
    // Stub fetch: collections endpoint returns one language ("en") with no items.
    globalThis.fetch = mock(async (input: unknown) => {
      const url = String(input);

      if (url.includes("configuration.json")) {
        return jsonResponse({
          response: { data: { available_language_tags: ["en"] } },
        });
      }
      if (url.includes("collections/view.json")) {
        return jsonResponse({
          response: { data: { slug: "test-slug", id: "coll-en" } },
        });
      }
      if (url.includes("collections/items.json")) {
        // Upstream returns a valid but empty collection.
        return jsonResponse({ response: { data: { collections: [] } } });
      }
      throw new Error(`unexpected fetch: ${url}`);
    }) as unknown as typeof fetch;

    // Minimal stub cache: starts with no rows, accumulates writes.
    const stored: Record<string, Record<string, unknown[]>> = {};

    const fakeCache = {
      getCollectionMetadata: async () => null,
      setCollectionMetadata: async () => {},
      getPlansForLanguages: async (_setId: string, langs: string[]) => {
        const setRow = stored[_setId] ?? {};
        const result: Record<string, unknown[]> = {};
        for (const lang of langs) {
          if (lang in setRow) result[lang] = setRow[lang];
        }
        return result;
      },
      setPlansForLanguages: async (
        _setId: string,
        plansByLang: Record<string, unknown[]>,
      ) => {
        stored[_setId] = { ...(stored[_setId] ?? {}), ...plansByLang };
      },
    } as unknown as YouVersionCache;

    // First call — cache is cold; "en" will be fetched and stored.
    const first = await processPlansForSetCached(123, fakeCache, {
      targetLangs: ["en"],
    });

    // "en" has zero plans but was successfully fetched — it must be stored.
    expect(stored["123"]).toBeDefined();
    expect("en" in stored["123"]).toBe(true);
    expect(stored["123"]["en"]).toEqual([]);

    // Second call — "en" is now in cache (empty array is a valid HIT).
    let itemsCallsSecondRun = 0;
    const originalMock = globalThis.fetch;
    globalThis.fetch = mock(async (input: unknown) => {
      if (String(input).includes("collections/items.json")) {
        itemsCallsSecondRun += 1;
      }
      return (originalMock as typeof fetch)(input as RequestInfo);
    }) as unknown as typeof fetch;

    const second = await processPlansForSetCached(123, fakeCache, {
      targetLangs: ["en"],
    });

    // No items.json call should have been made on the second run (cache HIT).
    expect(itemsCallsSecondRun).toBe(0);
    expect(second.cached).toBe(true);

    void first; // suppress unused-variable lint
  });

  test("a language that returns null (error) is NOT persisted and is retried next call", async () => {
    globalThis.fetch = mock(async (input: unknown) => {
      const url = String(input);

      if (url.includes("configuration.json")) {
        return jsonResponse({
          response: { data: { available_language_tags: ["en"] } },
        });
      }
      if (url.includes("collections/view.json")) {
        return jsonResponse({
          response: { data: { slug: "test-slug", id: "coll-en" } },
        });
      }
      if (url.includes("collections/items.json")) {
        // Always 5xx → fetchPlansForLanguage returns null (error, not empty).
        return jsonResponse({ error: "upstream" }, 503);
      }
      throw new Error(`unexpected fetch: ${url}`);
    }) as unknown as typeof fetch;

    const stored: Record<string, Record<string, unknown[]>> = {};

    const fakeCache = {
      getCollectionMetadata: async () => null,
      setCollectionMetadata: async () => {},
      getPlansForLanguages: async (_setId: string, langs: string[]) => {
        const setRow = stored[_setId] ?? {};
        const result: Record<string, unknown[]> = {};
        for (const lang of langs) {
          if (lang in setRow) result[lang] = setRow[lang];
        }
        return result;
      },
      setPlansForLanguages: async (
        _setId: string,
        plansByLang: Record<string, unknown[]>,
      ) => {
        stored[_setId] = { ...(stored[_setId] ?? {}), ...plansByLang };
      },
    } as unknown as YouVersionCache;

    await processPlansForSetCached(123, fakeCache, { targetLangs: ["en"] });

    // Errored language must NOT be persisted.
    expect(stored["123"] === undefined || !("en" in (stored["123"] ?? {}))).toBe(
      true,
    );
  });
});

// ── Bug H2 regression: all-failed collection-metadata must NOT be cached ─────
describe("getCollectionsByLanguageCached – collection-metadata cache poisoning", () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
    mock.restore();
  });

  test("does NOT write cache when every tag fetch fails (all collections empty)", async () => {
    // Stub: config returns one language; collection view always 5xx so
    // fetchCollectionForTag returns null for every tag → collections: [].
    globalThis.fetch = mock(async (input: unknown) => {
      const url = String(input);
      if (url.includes("configuration.json")) {
        return jsonResponse({
          response: { data: { available_language_tags: ["en"] } },
        });
      }
      if (url.includes("collections/view.json")) {
        // First call is getSlug (returns slug), subsequent calls are per-tag
        // fetchCollectionForTag — return 5xx so collectionId is absent.
        if (url.includes("language_tag=en")) {
          return jsonResponse({ error: "upstream" }, 503);
        }
        // getSlug call (no language_tag param) returns a valid slug
        return jsonResponse({ response: { data: { slug: "prayer" } } });
      }
      throw new Error(`unexpected fetch: ${url}`);
    }) as unknown as typeof fetch;

    let setCalled = false;
    const fakeCache = {
      getCollectionMetadata: async () => null,
      setCollectionMetadata: async () => {
        setCalled = true;
      },
    } as unknown as YouVersionCache;

    const result = await getCollectionsByLanguageCached(123, fakeCache);

    // An all-failed fetch produces an empty collections list — must NOT be cached.
    expect(setCalled).toBe(false);
    expect(result.collections).toEqual([]);
  });

  test("writes cache when at least one tag succeeds", async () => {
    globalThis.fetch = mock(async (input: unknown) => {
      const url = String(input);
      if (url.includes("configuration.json")) {
        return jsonResponse({
          response: { data: { available_language_tags: ["en"] } },
        });
      }
      if (url.includes("collections/view.json")) {
        return jsonResponse({
          response: { data: { slug: "prayer", id: "coll-1" } },
        });
      }
      throw new Error(`unexpected fetch: ${url}`);
    }) as unknown as typeof fetch;

    let setCalled = false;
    const fakeCache = {
      getCollectionMetadata: async () => null,
      setCollectionMetadata: async () => {
        setCalled = true;
      },
    } as unknown as YouVersionCache;

    const result = await getCollectionsByLanguageCached(123, fakeCache);

    // One successful tag → collections has an entry → cache must be written.
    expect(setCalled).toBe(true);
    expect(result.collections.length).toBeGreaterThan(0);
  });

  test("returns cache HIT without calling upstream when metadata is already cached", async () => {
    let fetchCalled = false;
    globalThis.fetch = mock(async () => {
      fetchCalled = true;
      return jsonResponse({});
    }) as unknown as typeof fetch;

    const fakeCache = {
      getCollectionMetadata: async () => ({
        collections: { en: [42] },
        slug: "prayer",
      }),
      setCollectionMetadata: async () => {},
    } as unknown as YouVersionCache;

    const result = await getCollectionsByLanguageCached(123, fakeCache);

    expect(fetchCalled).toBe(false);
    expect(result.cached).toBe(true);
    expect(result.slug).toBe("prayer");
    expect(result.collections).toHaveLength(1);
  });
});

describe("loadLanguageTags", () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
    mock.restore();
  });

  test("returns the language tags the API reports", async () => {
    globalThis.fetch = mock(async (input: unknown) => {
      if (String(input).includes("configuration.json")) {
        return jsonResponse({
          response: { data: { available_language_tags: ["en", "es"] } },
        });
      }
      throw new Error(`unexpected fetch: ${String(input)}`);
    }) as unknown as typeof fetch;

    const result = await loadLanguageTags();

    expect(result).toEqual(["en", "es"]);
  });

  // Throwing (rather than returning []) is what keeps unstable_cache from
  // memoizing an empty list for the full revalidate window after a transient
  // upstream failure.
  test("throws instead of resolving an empty list when the API yields none", async () => {
    globalThis.fetch = mock(async (input: unknown) => {
      if (String(input).includes("configuration.json")) {
        return jsonResponse({
          response: { data: { available_language_tags: [] } },
        });
      }
      throw new Error(`unexpected fetch: ${String(input)}`);
    }) as unknown as typeof fetch;

    expect(loadLanguageTags()).rejects.toThrow(/no language tags/i);
  });
});
