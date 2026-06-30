import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/server/api-handler";
import { processPlansForSetCached } from "@/lib/services/youversion-api";
import { YouVersionCache } from "@/lib/server/youversion-cache";
import { processPlansSchema } from "@/lib/validation/schemas";

export const POST = apiHandler(
  { auth: "admin", schema: processPlansSchema },
  async ({ body }) => {
    const { set_id, target_langs, plan_limit, plan_array_limit, force_refresh } =
      body;

    const cache = new YouVersionCache();

    if (force_refresh) {
      await cache.invalidateCollection(String(set_id));
    }

    const result = await processPlansForSetCached(set_id, cache, {
      targetLangs: target_langs,
      planLimit: plan_limit,
      planArrayLimit: plan_array_limit,
      forceRefresh: force_refresh,
    });

    return NextResponse.json(result, {
      headers: { "X-Cache": result.cached ? "HIT" : "MISS" },
    });
  },
);
