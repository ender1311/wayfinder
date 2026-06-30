import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/server/api-handler";
import { ApiError } from "@/lib/server/api-auth";
import { fetchPlanDetails } from "@/lib/services/youversion-api";

export const GET = apiHandler({ auth: "admin" }, async ({ params }) => {
  const { id } = params;

  if (!id) {
    throw new ApiError(400, "Plan ID is required");
  }

  const details = await fetchPlanDetails(id);
  if (!details) {
    throw new ApiError(404, "Plan details not found");
  }
  return NextResponse.json(details);
});
