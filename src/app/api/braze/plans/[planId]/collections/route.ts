import { NextResponse } from "next/server";
import type { PlanCollectionsResponse } from "@/types/plan-collections";
import { findCollectionsByPlanId } from "@/lib/server/plan-collections";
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
    return noCacheError("Plan ID is required.", 400);
  }

  try {
    const collections = await findCollectionsByPlanId(planId);
    const response: PlanCollectionsResponse = {
      plan_id: planId,
      collections,
    };

    return NextResponse.json(response, {
      headers: vercelCdnCacheHeaders("database-lookup"),
    });
  } catch (error) {
    console.error("[braze/plans/collections] failed to fetch collections", { planId, error });
    return noCacheError("Failed to fetch collections.", 500);
  }
}
