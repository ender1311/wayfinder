import { NextResponse } from "next/server";
import { fetchPlanDetails } from "@/lib/services/youversion-api";
import {
  noCacheError,
  vercelCdnCacheHeaders,
} from "@/lib/server/cache-headers";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ planId: string }> },
) {
  const { planId } = await params;

  if (!planId) {
    return noCacheError("Plan ID is required", 400);
  }

  try {
    const details = await fetchPlanDetails(planId);
    if (!details) {
      return noCacheError("Plan details not found", 404);
    }

    return NextResponse.json(details, {
      headers: vercelCdnCacheHeaders("immutable-reference-weekly"),
    });
  } catch (error) {
    console.error("Error fetching Braze plan details:", error);
    return noCacheError("Failed to fetch plan details", 500);
  }
}
