import { getSql } from "@/lib/server/postgres";

export interface StoredCollection {
  id: number;
  title: string;
  slug: string;
  createdAt?: string;
}

interface CollectionSeed {
  id: number;
  title: string;
  slug: string;
}

interface CollectionRow {
  collection_id: number;
  title: string;
  slug: string;
  created_at: Date;
}

const DEFAULT_COLLECTIONS: CollectionSeed[] = [
  { id: 404, title: "Featured Plans", slug: "featured-plans" },
  { id: 621, title: "Whole Bible", slug: "whole-bible" },
  { id: 17, title: "Christmas", slug: "christmas" },
  { id: 916, title: "Top 2025 Plans", slug: "top-2025-plans" },
];

function mapCollectionRow(row: CollectionRow): StoredCollection {
  return {
    id: row.collection_id,
    title: row.title,
    slug: row.slug,
    createdAt: row.created_at.toISOString(),
  };
}

export async function ensureDefaultUserCollections(
  userId: string,
): Promise<void> {
  const [{ count }] = await getSql()<{ count: string }[]>`
    SELECT COUNT(*)::text AS count
    FROM user_collections
    WHERE user_id = ${userId}
  `;

  if (Number(count) > 0) {
    return;
  }

  const rows = DEFAULT_COLLECTIONS.map((c) => ({
    user_id: userId,
    collection_id: c.id,
    title: c.title,
    slug: c.slug,
  }));
  await getSql()`
    INSERT INTO user_collections ${getSql()(rows)}
    ON CONFLICT (user_id, collection_id) DO NOTHING
  `;
}

export async function listUserCollections(
  userId: string,
): Promise<StoredCollection[]> {
  await ensureDefaultUserCollections(userId);
  const rows = await getSql()<CollectionRow[]>`
    SELECT collection_id, title, slug, created_at
    FROM user_collections
    WHERE user_id = ${userId}
    ORDER BY created_at ASC, collection_id ASC
  `;

  return rows.map(mapCollectionRow);
}

export async function addUserCollection(
  userId: string,
  collection: CollectionSeed,
): Promise<void> {

  await getSql()`
    INSERT INTO user_collections (user_id, collection_id, title, slug)
    VALUES (${userId}, ${collection.id}, ${collection.title}, ${collection.slug})
    ON CONFLICT (user_id, collection_id) DO UPDATE
    SET title = EXCLUDED.title,
        slug = EXCLUDED.slug
  `;
}

export async function updateUserCollection(
  userId: string,
  collectionId: number,
  data: { title: string },
): Promise<void> {

  await getSql()`
    UPDATE user_collections
    SET title = ${data.title}
    WHERE user_id = ${userId} AND collection_id = ${collectionId}
  `;
}

export async function deleteUserCollection(
  userId: string,
  collectionId: number,
): Promise<void> {

  await getSql()`
    DELETE FROM user_collections
    WHERE user_id = ${userId} AND collection_id = ${collectionId}
  `;
}
