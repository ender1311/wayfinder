import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/server/api-handler";
import { ApiError } from "@/lib/server/api-auth";
import { getSlug } from "@/lib/services/youversion-api";

/**
 * Lightweight endpoint to validate a collection set ID exists.
 * Only makes 1 API call (vs 80+ for the full collections endpoint).
 */
export const GET = apiHandler({ auth: "admin" }, async ({ params }) => {
  const { setId: setIdParam } = params;
  const setId = parseInt(setIdParam, 10);

  if (isNaN(setId) || setId <= 0) {
    throw new ApiError(400, "Invalid set ID");
  }

  const slug = await getSlug(setId);

  if (slug === "Unknown") {
    return NextResponse.json({ valid: false, error: "Collection not found" });
  }

  return NextResponse.json({ valid: true, slug });
});
