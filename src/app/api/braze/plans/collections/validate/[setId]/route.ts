import { NextResponse } from "next/server";
import { getSlug } from "@/lib/services/youversion-api";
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
    const slug = await getSlug(setId);

    if (slug === "Unknown") {
      return NextResponse.json(
        { valid: false, error: "Collection not found" },
        { headers: vercelCdnCacheHeaders("immutable-reference-weekly") },
      );
    }

    return NextResponse.json(
      { valid: true, slug },
      { headers: vercelCdnCacheHeaders("immutable-reference-weekly") },
    );
  } catch (error) {
    console.error("Error validating Braze collection:", error);
    return noCacheError("Failed to validate collection", 500);
  }
}
