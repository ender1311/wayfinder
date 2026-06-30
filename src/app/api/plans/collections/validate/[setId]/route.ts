import { NextResponse } from "next/server";
import { getSlug } from "@/lib/services/youversion-api";
import { vercelCdnCacheHeaders, noCacheError } from "@/lib/server/cache-headers";

/**
 * Lightweight endpoint to validate a collection set ID exists.
 * Only makes 1 API call (vs 80+ for the full collections endpoint).
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ setId: string }> },
) {
  const { setId: setIdParam } = await params;
  const setId = parseInt(setIdParam, 10);

  if (isNaN(setId) || setId <= 0) {
    return noCacheError("Invalid set ID", 400);
  }

  try {
    const slug = await getSlug(setId);

    if (slug === "Unknown") {
      return NextResponse.json(
        { valid: false, error: "Collection not found" },
        { headers: vercelCdnCacheHeaders("immutable-reference") },
      );
    }

    return NextResponse.json(
      { valid: true, slug },
      { headers: vercelCdnCacheHeaders("immutable-reference") },
    );
  } catch (err) {
    console.error("Error validating collection:", err);
    return noCacheError("Failed to validate collection", 500);
  }
}
