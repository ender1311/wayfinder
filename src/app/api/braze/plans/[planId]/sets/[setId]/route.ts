import { NextResponse } from "next/server";
import { hasPlanInSet } from "@/lib/server/plan-collections";
import {
  noCacheError,
  vercelCdnCacheHeaders,
} from "@/lib/server/cache-headers";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ planId: string; setId: string }> },
) {
  const { planId, setId } = await params;

  if (!planId || !setId) {
    return noCacheError("Plan ID and Set ID are required.", 400);
  }

  try {
    const exists = await hasPlanInSet(planId, setId);

    return NextResponse.json(
      { exists },
      { headers: vercelCdnCacheHeaders("database-lookup") },
    );
  } catch (error) {
    console.error("[braze/plans/sets] failed to check set membership", { planId, setId, error });
    return noCacheError("Failed to check membership.", 500);
  }
}
