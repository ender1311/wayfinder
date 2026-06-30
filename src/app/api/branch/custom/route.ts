import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/server/api-handler";
import { ApiError } from "@/lib/server/api-auth";
import { BRANCH_FETCH_TIMEOUT_MS, expandBranchLink } from "@/lib/server/branch-service";
import { createCustomBranchLinkSchema } from "@/lib/validation/schemas";

export const POST = apiHandler(
  { auth: "admin", schema: createCustomBranchLinkSchema },
  async ({ body }) => {
    const { url, iosUrl, androidUrl, campaign, channel, feature, tags } = body;

    const branchKey = process.env.BRANCH_KEY;
    if (!branchKey) {
      throw new ApiError(500, "Branch key is not configured.");
    }

    const platformData: Record<string, string> = {
      $desktop_url: url,
    };
    if (iosUrl) platformData.$ios_url = iosUrl;
    if (androidUrl) platformData.$android_url = androidUrl;

    let response: Response;
    let result: { url?: string; error?: { message?: string } };

    try {
      response = await fetch("https://api2.branch.io/v1/url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branch_key: branchKey,
          channel,
          campaign,
          feature,
          tags,
          data: platformData,
        }),
        signal: AbortSignal.timeout(BRANCH_FETCH_TIMEOUT_MS),
      });
      result = await response.json();
    } catch (err) {
      const message = err instanceof Error ? err.message : "An error occurred.";
      throw new ApiError(500, message);
    }

    if (!response.ok) {
      throw new ApiError(
        response.status,
        result?.error?.message || "Failed to create Branch link.",
      );
    }

    const branchUrl = result.url;
    if (!branchUrl) {
      throw new ApiError(500, "Branch did not return a URL.");
    }

    let branchLinkId: string | null = null;
    try {
      const expanded = await expandBranchLink(branchUrl);
      branchLinkId = expanded.id;
    } catch (err) {
      // Non-fatal: link was created, analytics may be limited
      console.warn("[branch-custom] expandBranchLink failed; saving without branchLinkId", {
        branchUrl,
        campaign,
        error: err instanceof Error ? err.message : String(err),
      });
    }

    return NextResponse.json({ url: branchUrl, branchLinkId });
  },
);
