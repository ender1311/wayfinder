/**
 * Teams Adaptive Card Builder
 * Creates Adaptive Cards for git commit notifications
 */

import type { GitCommit } from "@/types/notifications";
import type { TeamsAdaptiveCard } from "@/types/notifications";

export function buildCommitsAdaptiveCard(
  commits: GitCommit[],
  _appUrl?: string,
): TeamsAdaptiveCard {
  const bodyItems: Array<Record<string, unknown>> = [
    {
      type: "TextBlock",
      size: "Medium",
      weight: "Bolder",
      text: "New Features This Week",
    },
    {
      type: "TextBlock",
      text: `${commits.length} new feature(s) added in the last week:`,
      wrap: true,
      spacing: "Medium",
    },
  ];

  // Add each commit as a text block with optional link
  commits.forEach((commit) => {
    const commitText = commit.url
      ? `[${commit.sha}: ${commit.message}](https://github.com/${commit.url})`
      : `${commit.sha}: ${commit.message}`;

    bodyItems.push({
      type: "TextBlock",
      text: commitText,
      wrap: true,
      spacing: "Small",
    });

    // Add author and date info
    bodyItems.push({
      type: "TextBlock",
      text: `By ${commit.author} on ${commit.date.toLocaleDateString()}`,
      wrap: true,
      size: "Small",
      color: "Accent",
      spacing: "None",
    });
  });

  // Add separator
  if (commits.length > 0) {
    bodyItems.push({
      type: "TextBlock",
      text: "---",
      spacing: "Medium",
    });
  }

  return {
    $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
    type: "AdaptiveCard",
    version: "1.4",
    body: bodyItems,
  };
}

export function buildTestAdaptiveCard(): TeamsAdaptiveCard {
  return {
    $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
    type: "AdaptiveCard",
    version: "1.4",
    body: [
      {
        type: "TextBlock",
        size: "Medium",
        weight: "Bolder",
        text: "Test Notification",
      },
      {
        type: "TextBlock",
        text: "This is a test notification from Wayfinder. If you receive this, your Teams webhook is configured correctly!",
        wrap: true,
      },
    ],
  };
}
