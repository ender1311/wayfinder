import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/server/api-handler";
import { ApiError } from "@/lib/server/api-auth";
import { fetchPlanDetails } from "@/lib/services/youversion-api";

export const GET = apiHandler({ auth: "admin" }, async ({ params }) => {
  const { planId } = params;

  if (!planId) {
    throw new ApiError(400, "Plan ID is required");
  }

  const details = await fetchPlanDetails(planId);
  if (!details) {
    throw new ApiError(404, "Plan details not found");
  }
  return NextResponse.json(details);
});
