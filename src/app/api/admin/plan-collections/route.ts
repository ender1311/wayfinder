import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/server/api-handler";
import { ApiError } from "@/lib/server/api-auth";
import {
  createPlanCollectionMapping,
  deletePlanCollectionMapping,
  getPlanCollectionMapping,
} from "@/lib/server/plan-collections";
import { revalidatePlanCollectionRoutes } from "@/lib/server/revalidate-plan-collection-routes";
import {
  createPlanCollectionSchema,
  deletePlanCollectionSchema,
} from "@/lib/validation/schemas";

export const POST = apiHandler(
  { auth: "admin", schema: createPlanCollectionSchema },
  async ({ body }) => {
    const { plan_id, set_id, title } = body;

    const inserted = await createPlanCollectionMapping(plan_id, set_id, title);
    if (!inserted) {
      return NextResponse.json(
        { error: "Mapping already exists." },
        { status: 409 },
      );
    }

    revalidatePlanCollectionRoutes(plan_id, set_id);

    return NextResponse.json({ success: true, id: `${plan_id}_${set_id}` });
  },
);

export const DELETE = apiHandler(
  { auth: "admin", schema: deletePlanCollectionSchema },
  async ({ body }) => {
    const { plan_id, set_id } = body;

    const existing = await getPlanCollectionMapping(plan_id, set_id);
    if (!existing) {
      throw new ApiError(404, "Mapping not found.");
    }

    await deletePlanCollectionMapping(plan_id, set_id);
    revalidatePlanCollectionRoutes(plan_id, set_id);

    return NextResponse.json({ success: true });
  },
);
