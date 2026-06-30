import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/server/api-handler";
import { TeamsService } from "@/lib/services/teams";
import { buildCommitsAdaptiveCard } from "@/lib/services/teams-cards";
import type { GitCommit } from "@/types/notifications";
import { listActiveTeamsWebhooks } from "@/lib/server/teams-webhooks";

const WEEK_IN_MS = 7 * 24 * 60 * 60 * 1000;
const DEFAULT_GITHUB_REPO = "YouVersion/wayfinder";
const GITHUB_FETCH_TIMEOUT_MS = 10_000;

interface GitHubCommitAuthor {
  name?: string;
  date?: string;
}

interface GitHubCommitDetails {
  message?: string;
  author?: GitHubCommitAuthor;
}

interface GitHubCommitItem {
  sha?: string;
  html_url?: string;
  commit?: GitHubCommitDetails;
}

function toGitCommit(item: GitHubCommitItem): GitCommit | null {
  const sha = item.sha?.slice(0, 7);
  const messageLine = item.commit?.message?.split("\n")[0]?.trim();
  const author = item.commit?.author?.name?.trim() || "Unknown";
  const rawDate = item.commit?.author?.date;

  if (!sha || !messageLine || !rawDate) return null;
  if (messageLine.startsWith("Merge ")) return null;

  const date = new Date(rawDate);
  if (Number.isNaN(date.getTime())) return null;

  return {
    sha,
    message: messageLine,
    author,
    date,
    url: item.html_url?.replace(/^https?:\/\/github\.com\//, ""),
  };
}

async function fetchRecentCommits(): Promise<GitCommit[]> {
  const repository =
    process.env.NOTIFICATIONS_GITHUB_REPO ||
    process.env.GITHUB_REPOSITORY ||
    DEFAULT_GITHUB_REPO;
  const githubToken =
    process.env.NOTIFICATIONS_GITHUB_TOKEN || process.env.GITHUB_TOKEN;
  const since = new Date(Date.now() - WEEK_IN_MS).toISOString();

  const response = await fetch(
    `https://api.github.com/repos/${repository}/commits?since=${encodeURIComponent(since)}&per_page=50`,
    {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "wayfinder-next-notifications",
        ...(githubToken ? { Authorization: `Bearer ${githubToken}` } : {}),
      },
      cache: "no-store",
      signal: AbortSignal.timeout(GITHUB_FETCH_TIMEOUT_MS),
    },
  );

  if (!response.ok) {
    const body = await response.text();
    throw new Error(
      `GitHub commits request failed (${response.status}): ${body || response.statusText}`,
    );
  }

  const payload = (await response.json()) as GitHubCommitItem[];
  if (!Array.isArray(payload)) return [];

  return payload
    .map((item) => toGitCommit(item))
    .filter((item): item is GitCommit => item !== null);
}

export const POST = apiHandler({ auth: "admin" }, async () => {
  const [activeWebhooks, commits] = await Promise.all([
    listActiveTeamsWebhooks(),
    fetchRecentCommits(),
  ]);

  if (activeWebhooks.length === 0) {
    return NextResponse.json({
      success: true,
      message: "No active webhooks configured. Nothing to send.",
      commitCount: commits.length,
      sentCount: 0,
      failedCount: 0,
    });
  }

  const card = buildCommitsAdaptiveCard(commits);
  const summary =
    commits.length === 0
      ? "No new features this week"
      : `New features this week (${commits.length})`;

  const results = await Promise.all(
    activeWebhooks.map(async (webhook) => {
      const teamsService = new TeamsService(String(webhook.webhookUrl));
      const result = await teamsService.sendAdaptiveCard(card, summary);
      return {
        webhookId: String(webhook.id),
        success: result.success,
        message: result.message,
      };
    }),
  );

  const sent = results.filter((result) => result.success);
  const failed = results.filter((result) => !result.success);

  const message =
    failed.length === 0
      ? `Sent notifications to ${sent.length} webhook(s).`
      : `Sent to ${sent.length} webhook(s), ${failed.length} failed.`;

  return NextResponse.json({
    success: failed.length === 0,
    message,
    commitCount: commits.length,
    sentCount: sent.length,
    failedCount: failed.length,
    failures: failed,
  });
});
