import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { apiHandler } from "@/lib/server/api-handler";
import { bulkUpsertPlanCollectionMappings } from "@/lib/server/plan-collections";
import { importPlanCollectionsSchema } from "@/lib/validation/schemas";

export const POST = apiHandler(
  { auth: "admin", schema: importPlanCollectionsSchema },
  async ({ body }) => {
    await bulkUpsertPlanCollectionMappings(body.mappings);

    const uniquePlanIds = new Set<string>();
    const uniquePlanSetPairs = new Set<string>();
    for (const mapping of body.mappings) {
      uniquePlanIds.add(mapping.plan_id);
      uniquePlanSetPairs.add(`${mapping.plan_id}:${mapping.set_id}`);
    }
    const totalProcessed = body.mappings.length;

    // Batch-revalidate deduplicated routes after all mappings are processed
    for (const planId of uniquePlanIds) {
      revalidatePath(`/api/braze/plans/${planId}/collections`);
      revalidatePath(`/api/plans/${planId}/collections`);
    }

    for (const pair of uniquePlanSetPairs) {
      const [planId, setId] = pair.split(":");
      revalidatePath(`/api/braze/plans/${planId}/sets/${setId}`);
      revalidatePath(`/api/plans/${planId}/sets/${setId}`);
    }

    return NextResponse.json({
      success: true,
      imported: totalProcessed,
    });
  },
);
