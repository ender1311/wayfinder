import { getSql } from "@/lib/server/postgres";

export interface StoredVersion {
  id: string;
  name: string;
  createdAt?: string;
}

interface VersionSeed {
  id: string;
  name: string;
}

const DEFAULT_VERSIONS: VersionSeed[] = [
  { id: "1713", name: "CSB" },
  { id: "59", name: "ESV" },
  { id: "1", name: "KJV" },
  { id: "1613", name: "AL" },
  { id: "111", name: "NIV" },
  { id: "114", name: "NKJV" },
  { id: "116", name: "NLT" },
];

const ARABIC_VERSIONS: VersionSeed[] = [
  { id: "13", name: "AVD" },
  { id: "101", name: "KEH" },
  { id: "3193", name: "جزائري" },
  { id: "3878", name: "HNAV" },
  { id: "3944", name: "ACM" },
  { id: "4220", name: "CGB" },
  { id: "2810", name: "LRT" },
  { id: "3868", name: "NLRT" },
  { id: "4379", name: "KMAJ" },
];

const SPECIAL_USERS = [
  "nate.singleton@youversion.com",
  "dan.luk@youversion.com",
];

function getVersionsCollection(uid: string) {
  return uid;
}

function serializeVersion(row: {
  version_id: string;
  name: string;
  created_at: Date;
}): StoredVersion {
  return {
    id: row.version_id,
    name: row.name,
    createdAt: row.created_at.toISOString(),
  };
}

export function getDefaultVersionsForUser(
  email?: string | null,
): VersionSeed[] {
  const versions = [...DEFAULT_VERSIONS];

  if (email && SPECIAL_USERS.includes(email.toLowerCase())) {
    versions.push(...ARABIC_VERSIONS);
  }

  return versions;
}

export async function ensureDefaultUserVersions(
  uid: string,
  email?: string | null,
): Promise<void> {

  const versionsCollection = getVersionsCollection(uid);
  const rows = await getSql()<{ version_id: string }[]>`
    SELECT version_id
    FROM user_versions
    WHERE user_id = ${versionsCollection}
  `;
  const existingIds = new Set(rows.map((row) => row.version_id));
  const versionsToAdd = getDefaultVersionsForUser(email);
  const missingVersions = versionsToAdd.filter(
    (version) => !existingIds.has(version.id),
  );

  if (missingVersions.length === 0) {
    return;
  }

  await Promise.all(
    missingVersions.map((version) =>
      getSql()`
        INSERT INTO user_versions (user_id, version_id, name)
        VALUES (${versionsCollection}, ${version.id}, ${version.name})
        ON CONFLICT (user_id, version_id) DO NOTHING
      `,
    ),
  );
}

export async function listUserVersions(
  uid: string,
  email?: string | null,
): Promise<StoredVersion[]> {
  await ensureDefaultUserVersions(uid, email);
  const versionsCollection = getVersionsCollection(uid);
  const rows = await getSql()<{ version_id: string; name: string; created_at: Date }[]>`
    SELECT version_id, name, created_at
    FROM user_versions
    WHERE user_id = ${versionsCollection}
    ORDER BY name ASC, version_id ASC
  `;

  return rows.map((row) => serializeVersion(row));
}

export async function addUserVersion(
  uid: string,
  version: VersionSeed,
): Promise<void> {

  const versionsCollection = getVersionsCollection(uid);
  await getSql()`
    INSERT INTO user_versions (user_id, version_id, name)
    VALUES (${versionsCollection}, ${version.id}, ${version.name})
    ON CONFLICT (user_id, version_id) DO UPDATE
    SET name = EXCLUDED.name
  `;
}

export async function updateUserVersion(
  uid: string,
  versionId: string,
  data: { name: string },
): Promise<void> {

  const versionsCollection = getVersionsCollection(uid);
  await getSql()`
    UPDATE user_versions
    SET name = ${data.name}
    WHERE user_id = ${versionsCollection} AND version_id = ${versionId}
  `;
}

export async function deleteUserVersion(
  uid: string,
  versionId: string,
): Promise<void> {

  const versionsCollection = getVersionsCollection(uid);
  await getSql()`
    DELETE FROM user_versions
    WHERE user_id = ${versionsCollection} AND version_id = ${versionId}
  `;
}
