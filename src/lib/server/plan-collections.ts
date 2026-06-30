import { getSql } from "@/lib/server/postgres";

export interface PlanCollectionRecord {
  plan_id: string;
  set_id: string;
  title: string;
  created_at?: unknown;
  updated_at?: unknown;
}

interface PlanCollectionRow {
  plan_id: string;
  set_id: string;
  title: string;
  created_at: Date;
  updated_at: Date;
}

function mapPlanCollection(row: PlanCollectionRow): PlanCollectionRecord {
  return {
    plan_id: row.plan_id,
    set_id: row.set_id,
    title: row.title,
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
  };
}

export async function findCollectionsByPlanId(
  planId: string,
): Promise<Array<{ set_id: string; title: string }>> {

  const rows = await getSql()<PlanCollectionRow[]>`
    SELECT plan_id, set_id, title, created_at, updated_at
    FROM plan_collections
    WHERE plan_id = ${planId}
    ORDER BY set_id ASC
  `;

  return rows.map((row) => ({
    set_id: row.set_id,
    title: row.title,
  }));
}

export async function hasPlanCollectionMapping(
  planId: string,
  setId: string,
): Promise<boolean> {

  const rows = await getSql()<{ exists: boolean }[]>`
    SELECT EXISTS (
      SELECT 1
      FROM plan_collections
      WHERE plan_id = ${planId} AND set_id = ${setId}
    ) AS exists
  `;

  return Boolean(rows[0]?.exists);
}

export async function getPlanCollectionMapping(
  planId: string,
  setId: string,
): Promise<PlanCollectionRecord | null> {

  const rows = await getSql()<PlanCollectionRow[]>`
    SELECT plan_id, set_id, title, created_at, updated_at
    FROM plan_collections
    WHERE plan_id = ${planId} AND set_id = ${setId}
    LIMIT 1
  `;

  return rows[0] ? mapPlanCollection(rows[0]) : null;
}

/**
 * Atomically create a mapping. Returns true if a new row was inserted, false
 * if it already existed. ON CONFLICT DO NOTHING closes the check-then-insert
 * race: a concurrent insert can no longer throw a primary-key violation.
 */
export async function createPlanCollectionMapping(
  planId: string,
  setId: string,
  title: string,
): Promise<boolean> {

  const result = await getSql()`
    INSERT INTO plan_collections (plan_id, set_id, title)
    VALUES (${planId}, ${setId}, ${title})
    ON CONFLICT (plan_id, set_id) DO NOTHING
  `;
  return result.count > 0;
}

export async function upsertPlanCollectionMapping(
  planId: string,
  setId: string,
  title: string,
): Promise<void> {

  await getSql()`
    INSERT INTO plan_collections (plan_id, set_id, title)
    VALUES (${planId}, ${setId}, ${title})
    ON CONFLICT (plan_id, set_id) DO UPDATE
    SET title = EXCLUDED.title,
        updated_at = NOW()
  `;
}

export async function bulkUpsertPlanCollectionMappings(
  mappings: Array<{ plan_id: string; set_id: string; title: string }>,
): Promise<void> {
  if (mappings.length === 0) return;

  // Dedupe within the batch (last write wins) — Postgres errors if ON CONFLICT
  // DO UPDATE touches the same (plan_id, set_id) twice in one statement.
  const deduped = new Map<string, { plan_id: string; set_id: string; title: string }>();
  for (const mapping of mappings) {
    deduped.set(`${mapping.plan_id}:${mapping.set_id}`, mapping);
  }
  const rows = [...deduped.values()];

  const sql = getSql();
  await sql`
    INSERT INTO plan_collections ${sql(rows, "plan_id", "set_id", "title")}
    ON CONFLICT (plan_id, set_id) DO UPDATE
    SET title = EXCLUDED.title,
        updated_at = NOW()
  `;
}

export async function deletePlanCollectionMapping(
  planId: string,
  setId: string,
): Promise<void> {

  await getSql()`
    DELETE FROM plan_collections
    WHERE plan_id = ${planId} AND set_id = ${setId}
  `;
}

async function hasPlanInCachedSet(
  planId: string,
  setId: string,
): Promise<boolean> {

  const rows = await getSql()<{ exists: boolean }[]>`
    SELECT EXISTS (
      SELECT 1
      FROM cache_plans_by_language
      WHERE set_id = ${setId}
        AND jsonb_typeof(plans) = 'array'
        AND plans @> ${JSON.stringify([{ id: planId }])}::jsonb
    ) AS exists
  `;
  return Boolean(rows[0]?.exists);
}

async function hasCachedPlansForSet(setId: string): Promise<boolean> {

  const rows = await getSql()<{ exists: boolean }[]>`
    SELECT EXISTS (
      SELECT 1 FROM cache_plans_by_language
      WHERE set_id = ${setId}
    ) AS exists
  `;
  return Boolean(rows[0]?.exists);
}

const YV_HEADERS = {
  Referer: "http://yvapi.youversionapi.com",
  "X-YouVersion-Client": "youversion",
  "X-YouVersion-App-Platform": "internal",
  "X-YouVersion-App-Version": "1",
};

async function seedCacheForSet(setId: string): Promise<void> {
  // Get the English collection ID for this set
  const viewUrl = `https://reading-plans.youversionapi.com/3.1/collections/view.json?set_id=${setId}&language_tag=en`;
  const viewRes = await fetch(viewUrl, {
    headers: YV_HEADERS,
    signal: AbortSignal.timeout(10000),
  });
  if (!viewRes.ok) return;
  const viewData = await viewRes.json();
  const collectionId = viewData.response?.data?.id;
  if (!collectionId) return;

  // Fetch all plans in this collection
  const itemsUrl = `https://reading-plans.youversionapi.com/3.1/collections/items.json?ids[]=${collectionId}&page=*`;
  const itemsRes = await fetch(itemsUrl, {
    headers: YV_HEADERS,
    signal: AbortSignal.timeout(15000),
  });
  if (!itemsRes.ok) return;
  const itemsData = await itemsRes.json();
  const collections = itemsData.response?.data?.collections || [];

  const plans: Array<{ id: string; rating: number; url: string }> = [];
  for (const coll of collections) {
    for (const item of coll.items || []) {
      const id = String(item.id || "");
      if (id) {
        plans.push({
          id,
          rating: item.rating || 0,
          url: `https://www.bible.com/reading-plans/${id}`,
        });
      }
    }
  }

  if (plans.length > 0) {
  
    await getSql()`
      INSERT INTO cache_plans_by_language (set_id, language_tag, plans, cached_at)
      VALUES (${setId}, ${"en"}, ${JSON.stringify(plans)}::jsonb, ${Date.now()})
      ON CONFLICT (set_id, language_tag) DO UPDATE
      SET plans = EXCLUDED.plans, cached_at = EXCLUDED.cached_at
    `;
  }
}

export async function hasPlanInAnySet(
  planId: string,
  setIds: string[],
): Promise<boolean> {

  // Check manual mappings first — single query across all requested sets
  const directRows = await getSql()<{ exists: boolean }[]>`
    SELECT EXISTS (
      SELECT 1
      FROM plan_collections
      WHERE plan_id = ${planId} AND set_id = ANY(${setIds})
    ) AS exists
  `;
  if (Boolean(directRows[0]?.exists)) return true;

  // Check YouVersion API cache — single query across all requested sets
  const cachedRows = await getSql()<{ exists: boolean }[]>`
    SELECT EXISTS (
      SELECT 1
      FROM cache_plans_by_language
      WHERE set_id = ANY(${setIds})
        AND jsonb_typeof(plans) = 'array'
        AND plans @> ${JSON.stringify([{ id: planId }])}::jsonb
    ) AS exists
  `;
  return Boolean(cachedRows[0]?.exists);
}

export async function hasPlanInSet(
  planId: string,
  setId: string,
  options: { seedOnMiss?: boolean } = {},
): Promise<boolean> {
  // Check manual mappings first
  const directMatch = await hasPlanCollectionMapping(planId, setId);
  if (directMatch) return true;

  // Check YouVersion API cache
  const cachedMatch = await hasPlanInCachedSet(planId, setId);
  if (cachedMatch) return true;

  // If no cache exists for this set, seed from YouVersion API and recheck
  if (options.seedOnMiss) {
    const hasCache = await hasCachedPlansForSet(setId);
    if (!hasCache) {
      try {
        await seedCacheForSet(setId);
        return await hasPlanInCachedSet(planId, setId);
      } catch (error) {
        console.error(
          `[hasPlanInSet] Failed to seed cache for set ${setId}:`,
          error,
        );
      }
    }
  }

  return false;
}
