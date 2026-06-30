/**
 * Teams Service for sending Adaptive Cards to Microsoft Teams channels
 * Following Beacon's Teams integration pattern
 */

import { isAllowedTeamsWebhookUrl } from "@/lib/security/url-policy";

export interface TeamsClientOptions {
  webhookUrl: string;
  timeout?: number;
}

export interface AdaptiveCardPayload {
  type: "message";
  attachments: Array<{
    contentType: "application/vnd.microsoft.card.adaptive";
    contentUrl: null;
    content: Record<string, unknown>;
  }>;
}

export interface TeamsResponse {
  success: boolean;
  message: string;
  status?: number;
  body?: string;
}

export class TeamsClient {
  private webhookUrl: string;
  private timeout: number;

  constructor(options: TeamsClientOptions) {
    this.webhookUrl = options.webhookUrl;
    this.timeout = options.timeout ?? 30000;
  }

  async post(payload: AdaptiveCardPayload): Promise<Response> {
    if (!isAllowedTeamsWebhookUrl(this.webhookUrl)) {
      throw new Error("Teams webhook URL is not allowlisted.");
    }

    try {
      const response = await fetch(this.webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(this.timeout),
      });

      return response;
    } catch (error) {
      console.error("Teams webhook POST error:", error);
      throw error;
    }
  }
}

export class TeamsService {
  private client: TeamsClient | null = null;
  private hasValidWebhookUrl: boolean = false;

  constructor(webhookUrl?: string) {
    const normalizedWebhookUrl = webhookUrl?.trim();
    if (normalizedWebhookUrl && isAllowedTeamsWebhookUrl(normalizedWebhookUrl)) {
      this.client = new TeamsClient({ webhookUrl: normalizedWebhookUrl });
      this.hasValidWebhookUrl = true;
    } else if (normalizedWebhookUrl) {
      console.warn("Teams webhook URL rejected by allowlist.");
      this.hasValidWebhookUrl = false;
    } else {
      console.warn("Teams webhook URL missing.");
      this.hasValidWebhookUrl = false;
    }
  }

  async sendAdaptiveCard(
    cardBody: Record<string, unknown>,
    _summary: string = "",
  ): Promise<TeamsResponse> {
    if (!this.hasValidWebhookUrl || !this.client) {
      return {
        success: false,
        message: "Teams webhook URL is not configured.",
      };
    }

    const payload: AdaptiveCardPayload = {
      type: "message",
      attachments: [
        {
          contentType: "application/vnd.microsoft.card.adaptive",
          contentUrl: null,
          content: cardBody,
        },
      ],
    };

    try {
      const response = await this.client.post(payload);

      if (response.ok) {
        return {
          success: true,
          message: "Adaptive Card sent successfully.",
        };
      }

      const body = await response.text();
      console.error("Teams webhook failed", {
        status: response.status,
        body,
      });

      return {
        success: false,
        message: `Teams webhook returned status ${response.status}`,
        status: response.status,
        body,
      };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      console.error("Teams webhook exception:", errorMessage);

      return {
        success: false,
        message: `Teams webhook exception: ${errorMessage}`,
      };
    }
  }
}
