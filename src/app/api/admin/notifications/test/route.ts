import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/server/api-handler";
import { ApiError } from "@/lib/server/api-auth";
import { TeamsService } from "@/lib/services/teams";
import { buildTestAdaptiveCard } from "@/lib/services/teams-cards";
import { getTeamsWebhookById } from "@/lib/server/teams-webhooks";
import { testWebhookSchema } from "@/lib/validation/schemas";

export const POST = apiHandler(
  { auth: "admin", schema: testWebhookSchema },
  async ({ body }) => {
    const webhook = await getTeamsWebhookById(body.webhookId);
    if (!webhook) {
      throw new ApiError(404, "Webhook not found.");
    }

    if (!webhook.isActive) {
      throw new ApiError(400, "Webhook is not active.");
    }

    const teamsService = new TeamsService(webhook.webhookUrl);
    const card = buildTestAdaptiveCard();
    const result = await teamsService.sendAdaptiveCard(
      card,
      "Test Notification",
    );

    if (!result.success) {
      throw new ApiError(500, result.message);
    }

    return NextResponse.json({
      success: true,
      message: "Test notification sent successfully.",
    });
  },
);
