import { NextResponse } from "next/server";
import { getCollectionsByLanguageCached } from "@/lib/services/youversion-api";
import { YouVersionCache } from "@/lib/server/youversion-cache";
import {
  noCacheError,
  vercelCdnCacheHeaders,
} from "@/lib/server/cache-headers";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ setId: string }> },
) {
  const { setId: setIdParam } = await params;
  const setId = parseInt(setIdParam, 10);

  if (Number.isNaN(setId) || setId <= 0) {
    return noCacheError("Invalid set ID", 400);
  }

  try {
    const cache = new YouVersionCache();
    const result = await getCollectionsByLanguageCached(setId, cache);

    return NextResponse.json(result, {
      headers: vercelCdnCacheHeaders("immutable-reference-weekly"),
    });
  } catch (error) {
    console.error("Error fetching Braze collections:", error);
    return noCacheError("Failed to fetch collections", 500);
  }
}
