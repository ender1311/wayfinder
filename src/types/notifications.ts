export interface TeamsWebhook {
  id?: string;
  webhookUrl: string;
  channelName?: string;
  createdBy: string;
  createdAt: Date | string;
  isActive: boolean;
}

export interface GitCommit {
  sha: string;
  message: string;
  author: string;
  date: Date;
  url?: string;
}

export interface TeamsAdaptiveCard extends Record<string, unknown> {
  $schema: string;
  type: string;
  version: string;
  body: Array<Record<string, unknown>>;
}
