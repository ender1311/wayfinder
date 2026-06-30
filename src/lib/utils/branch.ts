/**
 * Branch link analytics dashboard URL
 */
export const BRANCH_ANALYTICS_URL = "https://branch.link/yHnw6dABBWb";

/**
 * Parameters for creating a Branch link
 */
export interface BranchLinkParams {
  fallbackUrl: string;
  campaign: string;
  channel?: string;
  feature?: string;
  tags?: string[];
  data?: Record<string, unknown>;
}

/**
 * Response from Branch link creation
 */
export interface BranchLinkResponse {
  url: string;
  /** Branch quick link ID from ~id, when available */
  branchLinkId?: string | null;
}

/**
 * A Branch link can only be created once there is a destination URL to fall
 * back to and a campaign name for tracking. Used to gate the create button so
 * users can't fire a request that the API would reject.
 */
export function canCreateBranchLink(params: {
  fallbackUrl: string;
  campaign: string;
}): boolean {
  return params.fallbackUrl.trim() !== "" && params.campaign.trim() !== "";
}

/**
 * Create a Branch link via the API
 * @param params - Branch link parameters
 * @returns Promise resolving to the created Branch link URL
 * @throws Error if the request fails or campaign is missing
 */
export async function createBranchLink(
  params: BranchLinkParams,
): Promise<BranchLinkResponse> {
  if (!params.campaign || params.campaign.trim() === "") {
    throw new Error("Campaign is required for tracking and analytics");
  }

  const response = await fetch("/api/branch", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      fallbackUrl: params.fallbackUrl,
      channel: params.channel,
      campaign: params.campaign,
      feature: params.feature,
      tags: params.tags || ["wayfinder-next", "api"],
      data: params.data,
    }),
  });

  const result = (await response.json()) as {
    url?: string;
    branchLinkId?: string | null;
    message?: string;
    error?: string;
  };

  if (!response.ok) {
    throw new Error(
      result?.message || result?.error || "Failed to create Branch link.",
    );
  }

  return {
    url: result.url!,
    branchLinkId: result.branchLinkId ?? null,
  };
}
