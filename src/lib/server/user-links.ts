import { randomUUID } from "node:crypto";
import type { SavedLink, SavedLinkCreate, SavedLinkSource } from "@/types/saved-link";
import { getSql } from "@/lib/server/postgres";

// Bound the result set so a heavy user can't stall the single-connection pool
// or balloon the response payload. The UI shows recent links, not all history.
const MAX_USER_LINKS = 500;

interface LinkRow {
  id: string;
  branch_url: string;
  branch_link_id: string | null;
  fallback_url: string;
  campaign: string;
  channel: string | null;
  feature: string | null;
  tags: string[] | null;
  data: Record<string, unknown> | null;
  source: string;
  title: string | null;
  created_at: Date;
}

function mapLinkRow(row: LinkRow): SavedLink {
  return {
    id: row.id,
    branchUrl: row.branch_url,
    branchLinkId: row.branch_link_id,
    fallbackUrl: row.fallback_url,
    campaign: row.campaign,
    channel: row.channel ?? undefined,
    feature: row.feature ?? undefined,
    tags: row.tags ?? undefined,
    data: row.data ?? undefined,
    source: row.source as SavedLinkSource,
    title: row.title ?? undefined,
    createdAt: row.created_at.toISOString(),
  };
}

export async function listUserLinks(userId: string): Promise<SavedLink[]> {

  const rows = await getSql()<LinkRow[]>`
    SELECT
      id,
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
    FROM user_links
    WHERE user_id = ${userId}
    ORDER BY created_at DESC
    LIMIT ${MAX_USER_LINKS}
  `;

  return rows.map(mapLinkRow);
}

export async function createUserLink(
  userId: string,
  link: Omit<SavedLinkCreate, "createdAt">,
): Promise<string> {

  const id = randomUUID();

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
      title
    ) VALUES (
      ${id},
      ${userId},
      ${link.branchUrl},
      ${link.branchLinkId},
      ${link.fallbackUrl},
      ${link.campaign},
      ${link.channel ?? null},
      ${link.feature ?? null},
      ${link.tags ? JSON.stringify(link.tags) : null}::jsonb,
      ${link.data ? JSON.stringify(link.data) : null}::jsonb,
      ${link.source},
      ${link.title ?? null}
    )
  `;

  return id;
}

export async function getUserLinkById(
  userId: string,
  linkId: string,
): Promise<SavedLink | null> {

  const rows = await getSql()<LinkRow[]>`
    SELECT
      id,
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
    FROM user_links
    WHERE user_id = ${userId} AND id = ${linkId}
    LIMIT 1
  `;

  return rows[0] ? mapLinkRow(rows[0]) : null;
}

export async function updateUserLinkBranchLinkId(
  userId: string,
  linkId: string,
  branchLinkId: string,
): Promise<void> {

  await getSql()`
    UPDATE user_links
    SET branch_link_id = ${branchLinkId}
    WHERE user_id = ${userId} AND id = ${linkId}
  `;
}
