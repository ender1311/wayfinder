import { getSql } from "@/lib/server/postgres";
import type {
  CachedConfiguration,
  CachedCollectionMetadata,
  CachedPlan,
  CachedPlanDetails,
  CachedPlans,
  CacheTTLConfig,
} from "@/types/youversion-cache";
import { DEFAULT_TTL } from "@/types/youversion-cache";

export class YouVersionCache {
  private ttl: CacheTTLConfig;

  constructor(ttl: CacheTTLConfig = DEFAULT_TTL) {
    this.ttl = ttl;
  }

  /**
   * Safely parse JSONB that may come back as a string from Postgres/Neon.
   * The postgres library on Vercel/Neon sometimes returns JSONB columns as
   * serialized strings instead of parsed objects.
   */
  private parseJsonb<T>(value: T | string): T {
    return typeof value === "string" ? JSON.parse(value) : value;
  }

  /**
   * Check if cached data is expired based on TTL.
   *
   * postgres returns BIGINT (cached_at) as a JS string, so coerce to a number
   * first — otherwise `string + number` concatenates and the entry would be
   * treated as never-expiring.
   */
  private isExpired(cachedAt: number | string, ttlDays: number): boolean {
    const now = Date.now();
    const expiryTime = Number(cachedAt) + ttlDays * 24 * 60 * 60 * 1000;
    return now > expiryTime;
  }

  /**
   * Get cached language tags configuration
   */
  async getConfiguration(): Promise<string[] | null> {
    try {

      const rows = await getSql()<CachedConfiguration[]>`
        SELECT language_tags AS "languageTags", cached_at AS "cachedAt"
        FROM cache_configuration
        WHERE id = 1
        LIMIT 1
      `;
      const data = rows[0];

      if (!data) {
        return null;
      }

      if (this.isExpired(data.cachedAt, this.ttl.configuration)) {
        return null;
      }

      const languageTags = this.parseJsonb<string[]>(data.languageTags);

      // An empty array is a poisoned entry (the API returned nothing when it
      // was written). Treat it as a miss so callers re-fetch.
      if (languageTags.length === 0) {
        return null;
      }

      return languageTags;
    } catch (error) {
      console.error("[youversion-cache] error getting cached configuration", { error });
      return null;
    }
  }

  /**
   * Cache language tags configuration
   */
  async setConfiguration(languageTags: string[]): Promise<void> {
    // Never persist an empty language list — caching it would serve an empty
    // dropdown for the full TTL after a transient API failure.
    if (languageTags.length === 0) {
      return;
    }

    try {

      await getSql()`
        INSERT INTO cache_configuration (id, language_tags, cached_at)
        VALUES (1, ${JSON.stringify(languageTags)}::jsonb, ${Date.now()})
        ON CONFLICT (id) DO UPDATE
        SET language_tags = EXCLUDED.language_tags,
            cached_at = EXCLUDED.cached_at
      `;
    } catch (error) {
      console.error("[youversion-cache] error caching configuration", { error });
    }
  }

  /**
   * Get cached collection metadata for a set
   */
  async getCollectionMetadata(
    setId: string,
  ): Promise<{ collections: Record<string, number[]>; slug: string } | null> {
    try {

      const rows = await getSql()<CachedCollectionMetadata[]>`
        SELECT
          set_id AS "setId",
          slug,
          collections,
          cached_at AS "cachedAt"
        FROM cache_collection_metadata
        WHERE set_id = ${setId}
        LIMIT 1
      `;
      const data = rows[0];

      if (!data) {
        return null;
      }

      if (this.isExpired(data.cachedAt, this.ttl.collectionMetadata)) {
        return null;
      }

      const collections = this.parseJsonb<Record<string, number[]>>(data.collections);

      // An empty collections map is a poisoned entry written during a transient
      // upstream outage (all tag fetches failed). Treat it as a miss so the
      // next request re-fetches rather than serving zero plans for up to 30 days.
      if (Object.keys(collections).length === 0) {
        return null;
      }

      return {
        collections,
        slug: data.slug || "Unknown", // Fallback for pre-existing docs missing slug
      };
    } catch (error) {
      console.error("[youversion-cache] error getting cached collection metadata", { error });
      return null;
    }
  }

  /**
   * Cache collection metadata for a set
   */
  async setCollectionMetadata(
    setId: string,
    collections: Record<string, number[]>,
    slug: string,
  ): Promise<void> {
    try {

      await getSql()`
        INSERT INTO cache_collection_metadata (set_id, slug, collections, cached_at)
        VALUES (${setId}, ${slug}, ${JSON.stringify(collections)}::jsonb, ${Date.now()})
        ON CONFLICT (set_id) DO UPDATE
        SET slug = EXCLUDED.slug,
            collections = EXCLUDED.collections,
            cached_at = EXCLUDED.cached_at
      `;
    } catch (error) {
      console.error("[youversion-cache] error caching collection metadata", { error });
    }
  }

  /**
   * Get cached plans for specific languages in a set
   * Returns a map of languageTag -> plans (only for non-expired cached languages)
   */
  async getPlansForLanguages(
    setId: string,
    languageTags: string[],
  ): Promise<Record<string, CachedPlan[]>> {
    try {
      if (languageTags.length === 0) {
        return {};
      }

      const rows = await getSql()<CachedPlans[]>`
        SELECT
          set_id AS "setId",
          language_tag AS "languageTag",
          plans,
          cached_at AS "cachedAt"
        FROM cache_plans_by_language
        WHERE set_id = ${setId}
          AND language_tag IN ${getSql()(languageTags)}
      `;

      const result: Record<string, CachedPlan[]> = {};

      for (const data of rows) {
        if (this.isExpired(data.cachedAt, this.ttl.plans)) {
          continue;
        }

        result[data.languageTag] = this.parseJsonb<CachedPlan[]>(data.plans);
      }

      return result;
    } catch (error) {
      console.error("[youversion-cache] error getting cached plans", { error });
      return {};
    }
  }

  /**
   * Cache plans for a specific language in a set
   */
  async setPlansForLanguage(
    setId: string,
    languageTag: string,
    plans: CachedPlan[],
  ): Promise<void> {
    try {

      await getSql()`
        INSERT INTO cache_plans_by_language (set_id, language_tag, plans, cached_at)
        VALUES (${setId}, ${languageTag}, ${JSON.stringify(plans)}::jsonb, ${Date.now()})
        ON CONFLICT (set_id, language_tag) DO UPDATE
        SET plans = EXCLUDED.plans,
            cached_at = EXCLUDED.cached_at
      `;
    } catch (error) {
      console.error("[youversion-cache] error caching plans for language", { error });
    }
  }

  /**
   * Cache plans for multiple languages in batch
   */
  async setPlansForLanguages(
    setId: string,
    plansByLanguage: Record<string, CachedPlan[]>,
  ): Promise<void> {
    const entries = Object.entries(plansByLanguage);
    if (entries.length === 0) return;

    try {
      const sql = getSql();
      const cachedAt = Date.now();
      const rows = entries.map(([languageTag, plans]) => ({
        set_id: setId,
        language_tag: languageTag,
        plans: sql.json(plans as unknown as Parameters<typeof sql.json>[0]),
        cached_at: cachedAt,
      }));

      await sql`
        INSERT INTO cache_plans_by_language ${sql(rows, "set_id", "language_tag", "plans", "cached_at")}
        ON CONFLICT (set_id, language_tag) DO UPDATE
        SET plans = EXCLUDED.plans,
            cached_at = EXCLUDED.cached_at
      `;
    } catch (error) {
      console.error("[youversion-cache] error batch caching plans", error);
    }
  }

  /**
   * Get cached per-plan details (publisher, total days) for the given plan IDs.
   * Returns a map keyed by plan ID, containing only non-expired entries. A null
   * publisher/totalDays is a legitimate cached value (the plan genuinely lacks
   * details) and is returned as-is to avoid re-fetching it from the API.
   */
  async getPlanDetails(
    planIds: string[],
  ): Promise<
    Record<string, { publisher: string | null; totalDays: number | null }>
  > {
    if (planIds.length === 0) {
      return {};
    }

    try {
      const sql = getSql();
      const rows = await sql<CachedPlanDetails[]>`
        SELECT
          plan_id AS "planId",
          publisher,
          total_days AS "totalDays",
          cached_at AS "cachedAt"
        FROM cache_plan_details
        WHERE plan_id IN ${sql(planIds)}
      `;

      const result: Record<
        string,
        { publisher: string | null; totalDays: number | null }
      > = {};

      for (const row of rows) {
        if (this.isExpired(row.cachedAt, this.ttl.planDetails)) {
          continue;
        }
        result[row.planId] = {
          publisher: row.publisher,
          totalDays: row.totalDays,
        };
      }

      return result;
    } catch (error) {
      console.error("[youversion-cache] error getting cached plan details", error);
      return {};
    }
  }

  /**
   * Cache per-plan details in a single batched upsert. Entries with a null
   * publisher/totalDays are cached too, so plans that genuinely lack details
   * aren't re-fetched on every request.
   */
  async setPlanDetails(
    entries: Array<{
      planId: string;
      publisher: string | null;
      totalDays: number | null;
    }>,
  ): Promise<void> {
    if (entries.length === 0) {
      return;
    }

    try {
      const sql = getSql();
      const cachedAt = Date.now();

      // Dedup within the batch — a single INSERT ... ON CONFLICT statement
      // errors if the same key appears twice. Last entry wins.
      const byId = new Map<
        string,
        {
          plan_id: string;
          publisher: string | null;
          total_days: number | null;
          cached_at: number;
        }
      >();
      for (const entry of entries) {
        byId.set(entry.planId, {
          plan_id: entry.planId,
          publisher: entry.publisher,
          total_days: entry.totalDays,
          cached_at: cachedAt,
        });
      }
      const rows = [...byId.values()];

      await sql`
        INSERT INTO cache_plan_details ${sql(rows, "plan_id", "publisher", "total_days", "cached_at")}
        ON CONFLICT (plan_id) DO UPDATE
        SET publisher = EXCLUDED.publisher,
            total_days = EXCLUDED.total_days,
            cached_at = EXCLUDED.cached_at
      `;
    } catch (error) {
      console.error("[youversion-cache] error caching plan details", error);
    }
  }

  /**
   * Invalidate all cached data for a collection set
   */
  async invalidateCollection(setId: string): Promise<void> {
    try {

      await getSql()`
        DELETE FROM cache_collection_metadata
        WHERE set_id = ${setId}
      `;
      await getSql()`
        DELETE FROM cache_plans_by_language
        WHERE set_id = ${setId}
      `;
    } catch (error) {
      console.error("[youversion-cache] error invalidating collection cache", { error });
    }
  }

  /**
   * Invalidate configuration cache
   */
  async invalidateConfiguration(): Promise<void> {
    try {

      await getSql()`
        DELETE FROM cache_configuration
        WHERE id = 1
      `;
    } catch (error) {
      console.error("[youversion-cache] error invalidating configuration cache", { error });
    }
  }
}
