import { adminDb } from "@/lib/server/firebase-admin";
import { closePostgres, ensurePostgresSchema, getSql } from "@/lib/server/postgres";

function coerceDate(value: unknown): Date {
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof value.toDate === "function"
  ) {
    return value.toDate();
  }

  if (value instanceof Date) {
    return value;
  }

  if (typeof value === "string" || typeof value === "number") {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) {
      return date;
    }
  }

  return new Date();
}

async function migrateUserData(): Promise<{
  users: number;
  versions: number;
  collections: number;
  links: number;
}> {
  console.log("Reading Firestore users...");
  const userDocs = await adminDb.collection("users").listDocuments();
  let versions = 0;
  let collections = 0;
  let links = 0;
  let processedUsers = 0;

  console.log(`Found ${userDocs.length} Firestore user documents.`);

  for (const userDoc of userDocs) {
    const userId = userDoc.id;
    const [versionsSnap, collectionsSnap, linksSnap] = await Promise.all([
      userDoc.collection("versions").get(),
      userDoc.collection("collections").get(),
      userDoc.collection("links").get(),
    ]);

    for (const doc of versionsSnap.docs) {
      const data = doc.data();
      await getSql()`
        INSERT INTO user_versions (user_id, version_id, name, created_at)
        VALUES (
          ${userId},
          ${doc.id},
          ${String(data.name ?? "")},
          ${coerceDate(data.createdAt)}
        )
        ON CONFLICT (user_id, version_id) DO UPDATE
        SET name = EXCLUDED.name
      `;
      versions += 1;
    }

    for (const doc of collectionsSnap.docs) {
      const data = doc.data();
      const collectionId = Number(doc.id);
      if (!Number.isInteger(collectionId)) {
        continue;
      }

      await getSql()`
        INSERT INTO user_collections (
          user_id,
          collection_id,
          title,
          slug,
          created_at
        ) VALUES (
          ${userId},
          ${collectionId},
          ${String(data.title ?? "")},
          ${String(data.slug ?? "")},
          ${coerceDate(data.createdAt)}
        )
        ON CONFLICT (user_id, collection_id) DO UPDATE
        SET title = EXCLUDED.title,
            slug = EXCLUDED.slug
      `;
      collections += 1;
    }

    for (const doc of linksSnap.docs) {
      const data = doc.data() as Record<string, unknown>;
      await getSql()`
        INSERT INTO user_links (
          id,
          user_id,
          branch_url,
          branch_link_id,
          fallback_url,
          campaign,
          channel,
          feature,
          tags,
          data,
          source,
          title,
          created_at
        ) VALUES (
          ${doc.id},
          ${userId},
          ${String(data.branchUrl ?? "")},
          ${typeof data.branchLinkId === "string" ? data.branchLinkId : null},
          ${String(data.fallbackUrl ?? "")},
          ${String(data.campaign ?? "")},
          ${typeof data.channel === "string" ? data.channel : null},
          ${typeof data.feature === "string" ? data.feature : null},
          ${data.tags ? JSON.stringify(data.tags) : null}::jsonb,
          ${data.data ? JSON.stringify(data.data) : null}::jsonb,
          ${String(data.source ?? "home")},
          ${typeof data.title === "string" ? data.title : null},
          ${coerceDate(data.createdAt)}
        )
        ON CONFLICT (id) DO UPDATE
        SET branch_link_id = EXCLUDED.branch_link_id,
            title = EXCLUDED.title,
            tags = EXCLUDED.tags,
            data = EXCLUDED.data
      `;
      links += 1;
    }

    processedUsers += 1;
    if (processedUsers % 10 === 0 || processedUsers === userDocs.length) {
      console.log(
        `Migrated ${processedUsers}/${userDocs.length} users (${versions} versions, ${collections} collections, ${links} links).`,
      );
    }
  }

  return {
    users: userDocs.length,
    versions,
    collections,
    links,
  };
}

async function migrateMasterCollections(): Promise<number> {
  console.log("Reading Firestore master collections...");
  const doc = await adminDb.collection("app_data").doc("master_collections").get();
  if (!doc.exists) {
    return 0;
  }

  const data = doc.data() as { collections?: Array<Record<string, unknown>> };
  const collections = data.collections ?? [];

  for (const item of collections) {
    const id = Number(item.id);
    if (!Number.isInteger(id)) {
      continue;
    }

    await getSql()`
      INSERT INTO master_collections (
        id,
        slug,
        title,
        category,
        discovered_at,
        updated_at
      ) VALUES (
        ${id},
        ${String(item.slug ?? "")},
        ${String(item.title ?? "")},
        ${String(item.category ?? "other")},
        ${coerceDate(item.discoveredAt)},
        NOW()
      )
      ON CONFLICT (id) DO NOTHING
    `;
  }

  return collections.length;
}

async function migratePlanCollections(): Promise<number> {
  console.log("Reading Firestore plan collections...");
  const snapshot = await adminDb.collection("plan_collections").get();

  for (const doc of snapshot.docs) {
    const data = doc.data();
    await getSql()`
      INSERT INTO plan_collections (
        plan_id,
        set_id,
        title,
        created_at,
        updated_at
      ) VALUES (
        ${String(data.plan_id ?? "")},
        ${String(data.set_id ?? "")},
        ${String(data.title ?? "")},
        ${coerceDate(data.created_at)},
        ${coerceDate(data.updated_at)}
      )
      ON CONFLICT (plan_id, set_id) DO UPDATE
      SET title = EXCLUDED.title,
          updated_at = EXCLUDED.updated_at
    `;
  }

  return snapshot.size;
}

async function migrateTeamsWebhooks(): Promise<number> {
  console.log("Reading Firestore Teams webhooks...");
  const snapshot = await adminDb.collection("teams_webhooks").get();

  for (const doc of snapshot.docs) {
    const data = doc.data();
    await getSql()`
      INSERT INTO teams_webhooks (
        id,
        webhook_url,
        channel_name,
        created_by,
        created_at,
        is_active
      ) VALUES (
        ${doc.id},
        ${String(data.webhookUrl ?? "")},
        ${String(data.channelName ?? "")},
        ${String(data.createdBy ?? "")},
        ${coerceDate(data.createdAt)},
        ${data.isActive !== false}
      )
      ON CONFLICT (id) DO UPDATE
      SET webhook_url = EXCLUDED.webhook_url,
          channel_name = EXCLUDED.channel_name,
          created_by = EXCLUDED.created_by,
          is_active = EXCLUDED.is_active
    `;
  }

  return snapshot.size;
}

async function main() {
  console.log("Ensuring Postgres schema...");
  await ensurePostgresSchema();

  console.log("Starting Firestore to Postgres migration...");
  const userData = await migrateUserData();
  const masterCollections = await migrateMasterCollections();
  const planCollections = await migratePlanCollections();
  const teamsWebhooks = await migrateTeamsWebhooks();

  console.log("Firestore to Postgres migration complete.");
  console.log(
    JSON.stringify(
      {
        userData,
        masterCollections,
        planCollections,
        teamsWebhooks,
        cacheMigrated: false,
      },
      null,
      2,
    ),
  );
}

main()
  .catch((error) => {
    console.error("Firestore to Postgres migration failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePostgres();
  });
