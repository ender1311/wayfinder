import type { CollectionCategory } from "@/lib/data/collections";
import { getSql } from "@/lib/server/postgres";

export interface StoredMasterCollection {
  id: number;
  slug: string;
  title: string;
  category: CollectionCategory;
  discoveredAt?: string;
  lastAccessedAt?: string;
}

interface MasterCollectionRow {
  id: number;
  slug: string;
  title: string;
  category: string;
  discovered_at: Date;
  last_accessed_at: Date | null;
}

function mapMasterCollection(
  row: MasterCollectionRow,
): StoredMasterCollection {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    category: row.category as CollectionCategory,
    discoveredAt: row.discovered_at.toISOString(),
    lastAccessedAt: row.last_accessed_at?.toISOString(),
  };
}

// Bound the result set so this read can't stall the single-connection pool or
// balloon the payload as the discovered-collection table grows over time.
const MAX_MASTER_COLLECTIONS = 500;

export async function listMasterCollections(): Promise<StoredMasterCollection[]> {
  const rows = await getSql()<MasterCollectionRow[]>`
    SELECT id, slug, title, category, discovered_at, last_accessed_at
    FROM master_collections
    ORDER BY last_accessed_at DESC NULLS LAST, id ASC
    LIMIT ${MAX_MASTER_COLLECTIONS}
  `;

  return rows.map(mapMasterCollection);
}

// Lightweight upsert that bumps last_accessed_at and returns only the touched
// row — used by the collection-touch endpoint so the client can update its
// local state without re-fetching the full 500-row list.
export async function touchMasterCollection(input: {
  id: number;
  slug: string;
  title: string;
  category: CollectionCategory;
}): Promise<StoredMasterCollection> {
  const rows = await getSql()<MasterCollectionRow[]>`
    INSERT INTO master_collections (id, slug, title, category, last_accessed_at)
    VALUES (${input.id}, ${input.slug}, ${input.title}, ${input.category}, NOW())
    ON CONFLICT (id) DO UPDATE SET last_accessed_at = NOW()
    RETURNING id, slug, title, category, discovered_at, last_accessed_at
  `;

  // The INSERT...RETURNING always returns exactly one row.
  return mapMasterCollection(rows[0]);
}
