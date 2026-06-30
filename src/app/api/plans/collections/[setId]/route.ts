import { NextRequest, NextResponse } from "next/server";
import { getCollectionsByLanguageCached } from "@/lib/services/youversion-api";
import { YouVersionCache } from "@/lib/server/youversion-cache";
import {
  vercelCdnCacheHeaders,
  noCacheHeaders,
  noCacheError,
} from "@/lib/server/cache-headers";
import { verifyAdminAuth } from "@/lib/server/admin-auth";
import { ApiError } from "@/lib/server/api-auth";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ setId: string }> },
) {
  const { setId: setIdParam } = await params;
  const setId = parseInt(setIdParam, 10);

  if (isNaN(setId) || setId <= 0) {
    return noCacheError("Invalid set ID", 400);
  }

  // Check for refresh query parameter
  const forceRefresh =
    request.nextUrl.searchParams.get("refresh") === "true";

  if (forceRefresh) {
    try {
      await verifyAdminAuth();
    } catch (error) {
      if (error instanceof ApiError) {
        return noCacheError(error.message, error.status);
      }
      throw error;
    }
  }

  try {
    const cache = new YouVersionCache();

    // If force refresh, invalidate cache first
    if (forceRefresh) {
      console.log(`[API] Force refreshing collection ${setId}`);
      await cache.invalidateCollection(String(setId));
    }

    const result = await getCollectionsByLanguageCached(setId, cache);

    if (forceRefresh) {
      return NextResponse.json(result, { headers: noCacheHeaders() });
    }

    const headers = result.cached
      ? vercelCdnCacheHeaders("dynamic-public")
      : vercelCdnCacheHeaders("dynamic-public-fresh");

    return NextResponse.json(result, { headers });
  } catch (err) {
    console.error("Error fetching collections:", err);
    return noCacheError("Failed to fetch collections", 500);
  }
}
