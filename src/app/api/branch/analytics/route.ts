import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/server/api-handler";
import { ApiError } from "@/lib/server/api-auth";
import { fetchBranchAnalytics } from "@/lib/server/branch-service";
import { getUserLinkById, updateUserLinkBranchLinkId } from "@/lib/server/user-links";

function getDefaultAnalyticsStartDate(): Date {
  const start = new Date();
  start.setDate(start.getDate() - 30);
  return start;
}

function formatAnalyticsDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export const GET = apiHandler(
  { auth: "user" },
  async ({ req, auth }): Promise<NextResponse> => {
    const { searchParams } = new URL(req.url);
    const linkId = searchParams.get("linkId");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");

    if (!linkId) {
      throw new ApiError(400, "Missing linkId.");
    }

    const userId = auth.uid;

    const link = await getUserLinkById(userId, linkId);
    if (!link) {
      console.warn("Branch analytics requested for missing saved link", {
        userId,
        linkId,
      });
      throw new ApiError(404, "Link not found or access denied.");
    }

    const branchLinkId = link.branchLinkId ?? null;
    const branchUrl = link.branchUrl ?? null;
    const campaign = link.campaign ?? null;
    if (!branchLinkId) {
      console.warn("Branch analytics requested without saved branchLinkId", {
        userId,
        linkId,
        hasBranchUrl: Boolean(branchUrl),
      });
    }

    const end = endDate ? new Date(endDate) : new Date();
    const start = startDate
      ? new Date(startDate)
      : getDefaultAnalyticsStartDate();

    if (
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      formatAnalyticsDate(end) < formatAnalyticsDate(start)
    ) {
      throw new ApiError(400, "Invalid analytics date range.");
    }

    const startStr = start.toISOString();
    const endStr = end.toISOString();

    const analytics = await fetchBranchAnalytics({
      linkId,
      branchLinkId,
      branchUrl,
      campaign,
      startDate: startStr,
      endDate: endStr,
    });

    if (analytics.branchLinkId && analytics.branchLinkId !== branchLinkId) {
      try {
        await updateUserLinkBranchLinkId(
          userId,
          linkId,
          analytics.branchLinkId,
        );
      } catch (updateError) {
        const message =
          updateError instanceof Error
            ? updateError.message
            : "Failed to backfill branchLinkId.";
        console.warn("Branch analytics backfill failed", {
          userId,
          linkId,
          recoveredBranchLinkId: analytics.branchLinkId,
          message,
        });
      }
    }

    return NextResponse.json(analytics);
  },
);
