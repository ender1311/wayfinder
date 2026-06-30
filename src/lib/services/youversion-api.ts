/**
 * YouVersion Reading Plans API Client
 * Server-side only - contains API credentials and makes external requests
 */

import { unstable_cache } from "next/cache";
import type { YouVersionCache } from "@/lib/server/youversion-cache";
import {
  buildPlanUrl,
  extractDays,
  extractPublisher,
  LANGUAGE_MAP,
  mapLanguageTag,
} from "./youversion-transforms";

// Re-export transforms so downstream code can import from either module
export {
  buildPlanUrl,
  extractDays,
  extractPublisher,
  LANGUAGE_MAP,
  mapLanguageTag,
};

// API Headers required by YouVersion
const YV_HEADERS = {
  Referer: "http://yvapi.youversionapi.com",
  "X-YouVersion-Client": "youversion",
  "X-YouVersion-App-Platform": "internal",
  "X-YouVersion-App-Version": "1",
};

// API Endpoints
const PLAN_CONFIG_URL =
  "https://reading-plans.youversionapi.com/3.1/configuration.json";
const COLLECTION_VIEW_URL =
  "https://reading-plans.youversionapi.com/3.1/collections/view.json?set_id={id}&language_tag={tag}";
const COLLECTION_ITEMS_URL =
  "https://reading-plans.youversionapi.com/3.1/collections/items.json";
const PLAN_VIEW_URL =
  "https://reading-plans.youversionapi.com/3.1/view.json?id={id}";

// Types
export interface CollectionInfo {
  language: string;
  collection_id: string;
  url: string;
}

export interface CollectionByLanguageResponse {
  set_id: number;
  slug: string;
  collections: CollectionInfo[];
  cassi_url: string;
  cached?: boolean;
}

export interface Plan {
  id: string;
  rating: number;
  url: string;
  title?: string;
  description?: string;
  days?: number;
  publisher?: string;
}

export interface ProcessResponse {
  set_id: number;
  slug: string;
  plans_by_language: Record<string, Plan[]>;
  available_languages: string[];
  cached?: boolean;
}

export interface LanguageTagsResponse {
  language_tags: string[];
  language_sets: Record<string, string[]>;
}

/**
 * Fetch plan details for a single plan ID
 */
export async function fetchPlanDetails(
  planId: string,
): Promise<{ publisher?: string; total_days?: number } | null> {
  const url = PLAN_VIEW_URL.replace("{id}", encodeURIComponent(planId));
  try {
    const response = await fetch(url, {
      headers: YV_HEADERS,
      signal: AbortSignal.timeout(10000),
    });
    if (response.ok) {
      const data = await response.json();
      const planData = data.response?.data;
      if (planData) {
        const publisher = extractPublisher(planData);
        const totalDays = extractDays(undefined, planData.total_days);

        return {
          publisher,
          total_days: totalDays > 0 ? totalDays : undefined,
        };
      }
    }
  } catch (error) {
    console.error(`[youversion-api] failed to fetch plan details for ${planId}`, error);
  }
  return null;
}

/**
 * Get available language tags from the YouVersion API
 */
export async function getLanguageTags(): Promise<string[]> {
  try {
    const response = await fetch(PLAN_CONFIG_URL, {
      headers: YV_HEADERS,
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      throw new Error(`Failed to fetch language tags: ${response.status}`);
    }
    const data = await response.json();
    return data.response?.data?.available_language_tags || [];
  } catch (error) {
    console.error("[youversion-api] error fetching language tags", error);
    return [];
  }
}

/**
 * Get the slug (title) for a collection set
 */
export async function getSlug(setId: number): Promise<string> {
  const url = COLLECTION_VIEW_URL.replace("{id}", String(setId)).replace(
    "{tag}",
    "en",
  );
  try {
    const response = await fetch(url, {
      headers: YV_HEADERS,
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      return "Unknown";
    }
    const data = await response.json();
    return data.response?.data?.slug || "Unknown";
  } catch {
    return "Unknown";
  }
}

/**
 * Fetch collection ID for a single language tag
 */
async function fetchCollectionForTag(
  setId: number,
  mappedTag: string,
): Promise<{ tag: string; collectionId: string } | null> {
  const url = COLLECTION_VIEW_URL.replace("{id}", String(setId)).replace(
    "{tag}",
    mappedTag,
  );
  try {
    const response = await fetch(url, {
      headers: YV_HEADERS,
      signal: AbortSignal.timeout(10000),
    });
    if (response.ok) {
      const data = await response.json();
      const collectionId = data.response?.data?.id;
      if (collectionId && collectionId !== "Unknown") {
        return { tag: mappedTag, collectionId: String(collectionId) };
      }
    }
  } catch {
    // Timeout or network error - ignore
  }
  return null;
}

/**
 * Get collections by language for a given set ID
 */
export async function getCollectionsByLanguage(
  setId: number,
): Promise<CollectionByLanguageResponse> {
  const [slug, langTags] = await Promise.all([
    getSlug(setId),
    getLanguageTags(),
  ]);

  // Map tags and fetch collections in parallel
  const tagsToFetch = langTags.map(mapLanguageTag);
  const uniqueTags = [...new Set(tagsToFetch)];

  // Fetch all collections in parallel with concurrency limit
  const BATCH_SIZE = 20;
  const collectionData: Record<string, string> = {};

  for (let i = 0; i < uniqueTags.length; i += BATCH_SIZE) {
    const batch = uniqueTags.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(
      batch.map((tag) => fetchCollectionForTag(setId, tag)),
    );

    for (const result of results) {
      if (result) {
        collectionData[result.tag] = result.collectionId;
      }
    }
  }

  const collections: CollectionInfo[] = Object.entries(collectionData).map(
    ([lang, collId]) => ({
      language: lang,
      collection_id: collId,
      url: `https://www.bible.com/reading-plans-collection/${collId}`,
    }),
  );

  return {
    set_id: setId,
    slug,
    collections,
    cassi_url: `https://cassi.thewardro.be/collections/${setId}/edit/`,
  };
}

/**
 * Batch fetch plan details (publisher and total_days) for multiple plan IDs
 */
async function batchFetchPlanDetails(
  planIds: string[],
  batchSize: number = 15,
): Promise<{
  publishers: Record<string, string | undefined>;
  totalDays: Record<string, number | undefined>;
}> {
  const publisherMap: Record<string, string | undefined> = {};
  const totalDaysMap: Record<string, number | undefined> = {};

  if (planIds.length === 0) {
    return { publishers: publisherMap, totalDays: totalDaysMap };
  }

  // Read the Postgres-backed cache first. Per-plan details are stable, so a
  // single batched read replaces the per-plan API fan-out for cache hits.
  const { YouVersionCache } = await import("@/lib/server/youversion-cache");
  const cache = new YouVersionCache();
  const cached = await cache.getPlanDetails(planIds);

  for (const [planId, details] of Object.entries(cached)) {
    publisherMap[planId] = details.publisher ?? undefined;
    totalDaysMap[planId] = details.totalDays ?? undefined;
  }

  // Only the plans absent from the cache need an API round-trip.
  const missing = planIds.filter((planId) => !(planId in cached));
  const fetched: Array<{
    planId: string;
    publisher: string | null;
    totalDays: number | null;
  }> = [];

  for (let i = 0; i < missing.length; i += batchSize) {
    const batch = missing.slice(i, i + batchSize);
    const results = await Promise.allSettled(
      batch.map(async (planId) => {
        const details = await fetchPlanDetails(planId);
        return {
          planId,
          publisher: details?.publisher,
          total_days: details?.total_days,
        };
      }),
    );

    for (const result of results) {
      if (result.status === "fulfilled" && result.value) {
        publisherMap[result.value.planId] = result.value.publisher;
        totalDaysMap[result.value.planId] = result.value.total_days;
        fetched.push({
          planId: result.value.planId,
          publisher: result.value.publisher ?? null,
          totalDays: result.value.total_days ?? null,
        });
      } else if (result.status === "rejected") {
        console.error(
          `[youversion-api] batchFetchPlanDetails failed to fetch plan details`,
          result.reason,
        );
      }
    }
  }

  // Persist freshly fetched details (including genuine nulls) so subsequent
  // requests don't re-fetch them. Fire-and-forget — failures are logged inside.
  if (fetched.length > 0) {
    await cache.setPlanDetails(fetched);
  }

  return { publishers: publisherMap, totalDays: totalDaysMap };
}

/**
 * Fetch plans for a single language/collection
 */
async function fetchPlansForLanguage(
  lang: string,
  collectionId: string,
  planLimit: number,
  planArrayLimit: number,
  fetchPublishers: boolean = true,
): Promise<{ lang: string; plans: Plan[] } | null> {
  const maxRetries = 3;
  let retryCount = 0;

  while (retryCount < maxRetries) {
    try {
      const params = new URLSearchParams();
      params.append("ids[]", collectionId);
      params.append("page", "*");

      const response = await fetch(
        `${COLLECTION_ITEMS_URL}?${params.toString()}`,
        {
          headers: YV_HEADERS,
          signal: AbortSignal.timeout(15000),
        },
      );

      if (response.ok) {
        const data = await response.json();
        const collections = data.response?.data?.collections || [];

        if (!collections.length) {
          return { lang, plans: [] };
        }

        const plansList: Array<{
          id: string;
          rating: number;
          title: string;
          description: string;
          days: number;
        }> = [];

        for (const collection of collections) {
          const plans = collection.items || [];
          for (const plan of plans) {
            const planId = String(plan.id || "Unknown");
            if (planId === "Unknown") continue;

            const planDays = extractDays(plan.days, plan.total_days);

            plansList.push({
              id: planId,
              rating: plan.rating || 0.0,
              title: plan.title || "",
              description: plan.about?.text || plan.description || "",
              days: planDays,
            });
          }
        }

        if (!plansList.length) {
          return { lang, plans: [] };
        }

        // Sort by rating and limit
        const sortedPlans = plansList
          .sort((a, b) => b.rating - a.rating)
          .slice(0, planLimit);

        // Fetch publishers and total_days for ALL sorted plans if requested (not just planArrayLimit)
        // This ensures publishers and days are available for all plans, not just the initial display
        // Note: COLLECTION_ITEMS_URL doesn't return total_days, so we fetch it from plan details endpoint
        let publisherMap: Record<string, string | undefined> = {};
        let totalDaysMap: Record<string, number | undefined> = {};
        if (fetchPublishers && sortedPlans.length > 0) {
          const planIdsToFetch = sortedPlans.map((p) => p.id);
          const details = await batchFetchPlanDetails(planIdsToFetch);
          publisherMap = details.publishers;
          totalDaysMap = details.totalDays;
        }

        // Return ALL sorted plans with publishers and total_days (up to planLimit), not just planArrayLimit
        // This ensures all plans have publishers and days when "Get Collections" is clicked
        const outputPlans: Plan[] = sortedPlans.map((p) => {
          // Use total_days from plan details API if available, otherwise fallback to days from collections API
          const fetchedDays = totalDaysMap[p.id];
          const outputDays =
            fetchedDays !== undefined && fetchedDays > 0
              ? fetchedDays
              : p.days > 0
                ? p.days
                : undefined;

          return {
            id: p.id,
            rating: p.rating,
            url: buildPlanUrl(p.id),
            title: p.title || undefined,
            description: p.description || undefined,
            days: outputDays,
            publisher: publisherMap[p.id],
          };
        });

        return { lang, plans: outputPlans };
      } else if (response.status === 404) {
        return { lang, plans: [] };
      }

      // Non-ok, non-404 (typically a transient 5xx). Count it as a retry so a
      // persistent upstream failure terminates instead of spinning forever.
      retryCount++;
      if (retryCount >= maxRetries) {
        console.error(
          `[youversion-api] upstream returned ${response.status} for ${lang} after ${maxRetries} attempts`,
        );
        return null;
      }
    } catch {
      retryCount++;
      if (retryCount >= maxRetries) {
        console.error(
          `[youversion-api] failed to fetch plans for ${lang} after ${maxRetries} retries`,
        );
        return null;
      }
    }
  }

  return null;
}

/**
 * Process plans for a set ID with optional language filters
 */
export async function processPlansForSet(
  setId: number,
  targetLangs?: string[],
  planLimit: number = 24,
  planArrayLimit: number = 8,
): Promise<ProcessResponse> {
  const collectionsResponse = await getCollectionsByLanguage(setId);
  const slug = collectionsResponse.slug;

  // Build language -> collection ID map
  const collectionIdByLang: Record<string, string> = {};
  for (const coll of collectionsResponse.collections) {
    collectionIdByLang[coll.language] = coll.collection_id;
  }

  // Use all available languages if none specified
  const availableLanguages = Object.keys(collectionIdByLang);
  const langsToProcess = targetLangs
    ? targetLangs.filter((lang) => lang in collectionIdByLang)
    : availableLanguages;

  // Fetch plans in parallel with batching
  const BATCH_SIZE = 20;
  const plansByLanguage: Record<string, Plan[]> = {};

  for (let i = 0; i < langsToProcess.length; i += BATCH_SIZE) {
    const batch = langsToProcess.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(
      batch.map((lang) =>
        fetchPlansForLanguage(
          lang,
          collectionIdByLang[lang],
          planLimit,
          planArrayLimit,
          true, // Always fetch publishers
        ),
      ),
    );

    for (const result of results) {
      if (result && result.plans.length > 0) {
        plansByLanguage[result.lang] = result.plans;
      }
    }
  }

  return {
    set_id: setId,
    slug,
    plans_by_language: plansByLanguage,
    available_languages: availableLanguages,
  };
}

// ============================================================================
// CACHED WRAPPER FUNCTIONS
// ============================================================================

/**
 * Get language tags with two-layer caching:
 * 1. Next.js Data Cache (in-memory, shared across requests, revalidates hourly)
 * 2. Postgres cache (persistent fallback for cold instances)
 */
/**
 * Resolve language tags from Postgres cache, falling back to the YouVersion
 * API. Throws when no tags can be resolved so the surrounding `unstable_cache`
 * does not memoize an empty list for the full revalidate window after a
 * transient upstream failure.
 */
export async function loadLanguageTags(): Promise<string[]> {
  const { YouVersionCache } = await import("@/lib/server/youversion-cache");
  const cache = new YouVersionCache();

  const cached = await cache.getConfiguration();
  if (cached && cached.length > 0) {
    return cached;
  }

  const languageTags = await getLanguageTags();
  if (languageTags.length === 0) {
    throw new Error("YouVersion API returned no language tags");
  }
  await cache.setConfiguration(languageTags);
  return languageTags;
}

export const getLanguageTagsCached = unstable_cache(loadLanguageTags, ["language-tags"], {
  revalidate: 3600,
});

/**
 * Get collections by language with caching
 */
export async function getCollectionsByLanguageCached(
  setId: number,
  cache: YouVersionCache,
): Promise<CollectionByLanguageResponse> {
  // Check cache first
  const cachedMetadata = await cache.getCollectionMetadata(String(setId));

  if (cachedMetadata) {
    // Reconstruct response from cached data
    const collections: CollectionInfo[] = [];
    for (const [lang, collIds] of Object.entries(cachedMetadata.collections)) {
      // Each language can have one collection ID (stored as array with 1 element for consistency)
      const collId = collIds[0];
      if (collId) {
        collections.push({
          language: lang,
          collection_id: String(collId),
          url: `https://www.bible.com/reading-plans-collection/${collId}`,
        });
      }
    }

    return {
      set_id: setId,
      slug: cachedMetadata.slug,
      collections,
      cassi_url: `https://cassi.thewardro.be/collections/${setId}/edit/`,
      cached: true,
    };
  }

  const response = await getCollectionsByLanguage(setId);

  // Convert to cache format: Record<language, [collectionId]>
  const cacheFormat: Record<string, number[]> = {};
  for (const coll of response.collections) {
    cacheFormat[coll.language] = [parseInt(coll.collection_id, 10)];
  }

  // Only persist when we got real data. An empty collections list means every
  // tag fetch failed (transient YouVersion outage) — caching it would serve
  // zero plans for up to 30 days. Mirror the empty-guard in setConfiguration.
  if (response.collections.length > 0) {
    await cache.setCollectionMetadata(String(setId), cacheFormat, response.slug);
  }

  return { ...response, cached: false };
}

/**
 * Process plans for a set with caching support
 * Handles partial cache hits by only fetching uncached languages
 */
export async function processPlansForSetCached(
  setId: number,
  cache: YouVersionCache,
  options: {
    targetLangs?: string[];
    planLimit?: number;
    planArrayLimit?: number;
    forceRefresh?: boolean;
  } = {},
): Promise<ProcessResponse> {
  const {
    targetLangs,
    planLimit = 24,
    planArrayLimit = 8,
    forceRefresh = false,
  } = options;

  const collectionsResponse = await getCollectionsByLanguageCached(
    setId,
    cache,
  );
  const slug = collectionsResponse.slug;

  // Build language -> collection ID map
  const collectionIdByLang: Record<string, string> = {};
  for (const coll of collectionsResponse.collections) {
    collectionIdByLang[coll.language] = coll.collection_id;
  }

  // Use all available languages if none specified
  const availableLanguages = Object.keys(collectionIdByLang);
  const langsToProcess = targetLangs
    ? targetLangs.filter((lang) => lang in collectionIdByLang)
    : availableLanguages;

  let plansByLanguage: Record<string, Plan[]> = {};
  let langsToFetch: string[] = [];

  // Check cache for each language (skip if forceRefresh)
  if (!forceRefresh) {
    const cachedPlans = await cache.getPlansForLanguages(
      String(setId),
      langsToProcess,
    );

    plansByLanguage = { ...cachedPlans };
    langsToFetch = langsToProcess.filter((lang) => !(lang in cachedPlans));
  } else {
    langsToFetch = langsToProcess;
  }

  // Fetch uncached languages from API
  if (langsToFetch.length > 0) {
    const BATCH_SIZE = 20;
    const freshPlans: Record<string, Plan[]> = {};

    for (let i = 0; i < langsToFetch.length; i += BATCH_SIZE) {
      const batch = langsToFetch.slice(i, i + BATCH_SIZE);
      const results = await Promise.all(
        batch.map((lang) =>
          fetchPlansForLanguage(
            lang,
            collectionIdByLang[lang],
            planLimit,
            planArrayLimit,
            true,
          ),
        ),
      );

      for (const result of results) {
        // Persist non-null results even when plans is empty: a null result
        // means a transient upstream error and must NOT be cached. An empty
        // array means the language genuinely has no plans and IS cacheable —
        // without this, the language is absent from cachedPlans on the next
        // request, re-added to langsToFetch, and re-fetched on every call.
        if (result !== null) {
          freshPlans[result.lang] = result.plans;
        }
      }
    }

    // Store fresh plans in cache (includes legitimately-empty languages).
    if (Object.keys(freshPlans).length > 0) {
      await cache.setPlansForLanguages(String(setId), freshPlans);
    }

    // Merge fresh plans with cached plans
    plansByLanguage = { ...plansByLanguage, ...freshPlans };
  }

  return {
    set_id: setId,
    slug,
    plans_by_language: plansByLanguage,
    available_languages: availableLanguages,
    cached: langsToFetch.length === 0,
  };
}
