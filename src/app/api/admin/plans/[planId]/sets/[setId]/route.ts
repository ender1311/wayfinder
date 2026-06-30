import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/server/api-handler";
import { ApiError } from "@/lib/server/api-auth";
import { hasPlanCollectionMapping } from "@/lib/server/plan-collections";

export const GET = apiHandler({ auth: "admin" }, async ({ params }) => {
  const { planId, setId } = params;

  if (!planId || !setId) {
    throw new ApiError(400, "Plan ID and Set ID are required.");
  }

  const exists = await hasPlanCollectionMapping(planId, setId);
  return NextResponse.json({ exists });
});
