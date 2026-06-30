import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/server/api-handler";
import {
  createTeamsWebhook,
  deleteTeamsWebhook,
  getTeamsWebhookById,
  listTeamsWebhooks,
} from "@/lib/server/teams-webhooks";
import { ApiError } from "@/lib/server/api-auth";
import {
  createWebhookSchema,
  deleteWebhookSchema,
} from "@/lib/validation/schemas";
import { redactWebhookUrl } from "@/lib/security/url-policy";

export const GET = apiHandler({ auth: "admin" }, async () => {
  const webhooks = await listTeamsWebhooks();
  const redactedWebhooks = webhooks.map((webhook) => ({
    ...webhook,
    webhookUrl: redactWebhookUrl(webhook.webhookUrl),
  }));
  return NextResponse.json({ success: true, webhooks: redactedWebhooks });
});

export const POST = apiHandler(
  { auth: "admin", schema: createWebhookSchema },
  async ({ auth, body }) => {
    const { webhookUrl, channelName } = body;
    const id = await createTeamsWebhook({
      webhookUrl,
      channelName,
      createdBy: auth.email || "",
    });
    return NextResponse.json({ success: true, id });
  },
);

export const DELETE = apiHandler(
  { auth: "admin", schema: deleteWebhookSchema },
  async ({ body }) => {
    const { webhookId } = body;

    const webhook = await getTeamsWebhookById(webhookId);
    if (!webhook) {
      throw new ApiError(404, "Webhook not found.");
    }

    await deleteTeamsWebhook(webhookId);

    return NextResponse.json({ success: true });
  },
);
