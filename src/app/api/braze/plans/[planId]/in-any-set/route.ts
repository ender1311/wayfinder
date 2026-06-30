import { NextResponse } from "next/server";
import { hasPlanInAnySet } from "@/lib/server/plan-collections";
import {
  noCacheError,
  vercelCdnCacheHeaders,
} from "@/lib/server/cache-headers";
import { inAnySetQuerySchema } from "@/lib/validation/schemas";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ planId: string }> },
) {
  const { planId } = await params;

  if (!planId) {
    return noCacheError("Plan ID is required.", 400);
  }

  const { searchParams } = new URL(request.url);
  const parsed = inAnySetQuerySchema.safeParse({
    ids: searchParams.get("ids") ?? "",
  });

  if (!parsed.success) {
    return noCacheError(
      "ids query param must be a comma-separated list of 1–20 set IDs.",
      400,
    );
  }

  try {
    const exists = await hasPlanInAnySet(planId, parsed.data.ids);
    return NextResponse.json(
      { exists },
      { headers: vercelCdnCacheHeaders("semi-static") },
    );
  } catch (error) {
    console.error("[braze/in-any-set] lookup failed", { planId, setIds: parsed.data.ids, error });
    return noCacheError("Failed to check membership.", 500);
  }
}
