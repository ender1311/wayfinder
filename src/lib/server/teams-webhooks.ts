import { randomUUID } from "node:crypto";
import type { TeamsWebhook } from "@/types/notifications";
import { getSql } from "@/lib/server/postgres";

interface TeamsWebhookRow {
  id: string;
  webhook_url: string;
  channel_name: string;
  created_by: string;
  created_at: Date;
  is_active: boolean;
}

function mapTeamsWebhook(row: TeamsWebhookRow): TeamsWebhook {
  return {
    id: row.id,
    webhookUrl: row.webhook_url,
    channelName: row.channel_name,
    createdBy: row.created_by,
    createdAt: row.created_at.toISOString(),
    isActive: row.is_active,
  };
}

export async function listTeamsWebhooks(): Promise<TeamsWebhook[]> {

  const rows = await getSql()<TeamsWebhookRow[]>`
    SELECT id, webhook_url, channel_name, created_by, created_at, is_active
    FROM teams_webhooks
    ORDER BY created_at DESC
  `;

  return rows.map(mapTeamsWebhook);
}

export async function listActiveTeamsWebhooks(): Promise<TeamsWebhook[]> {

  const rows = await getSql()<TeamsWebhookRow[]>`
    SELECT id, webhook_url, channel_name, created_by, created_at, is_active
    FROM teams_webhooks
    WHERE is_active = TRUE
    ORDER BY created_at DESC
  `;

  return rows.map(mapTeamsWebhook);
}

export async function getTeamsWebhookById(
  webhookId: string,
): Promise<TeamsWebhook | null> {

  const rows = await getSql()<TeamsWebhookRow[]>`
    SELECT id, webhook_url, channel_name, created_by, created_at, is_active
    FROM teams_webhooks
    WHERE id = ${webhookId}
    LIMIT 1
  `;

  return rows[0] ? mapTeamsWebhook(rows[0]) : null;
}

export async function createTeamsWebhook(input: {
  webhookUrl: string;
  channelName?: string;
  createdBy: string;
}): Promise<string> {

  const id = randomUUID();

  await getSql()`
    INSERT INTO teams_webhooks (id, webhook_url, channel_name, created_by, is_active)
    VALUES (
      ${id},
      ${input.webhookUrl},
      ${input.channelName ?? ""},
      ${input.createdBy},
      TRUE
    )
  `;

  return id;
}

export async function deleteTeamsWebhook(webhookId: string): Promise<void> {

  await getSql()`
    DELETE FROM teams_webhooks
    WHERE id = ${webhookId}
  `;
}
