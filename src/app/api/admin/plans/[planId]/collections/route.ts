import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/server/api-handler";
import { ApiError } from "@/lib/server/api-auth";
import type { PlanCollectionsResponse } from "@/types/plan-collections";
import { findCollectionsByPlanId } from "@/lib/server/plan-collections";

export const GET = apiHandler({ auth: "admin" }, async ({ params }) => {
  const { planId } = params;

  if (!planId) {
    throw new ApiError(400, "Plan ID is required.");
  }

  const collections = await findCollectionsByPlanId(planId);
  const response: PlanCollectionsResponse = {
    plan_id: planId,
    collections,
  };

  return NextResponse.json(response);
});
