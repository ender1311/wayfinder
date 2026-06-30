import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/server/api-handler";
import { ApiError } from "@/lib/server/api-auth";
import { getCollectionsByLanguage } from "@/lib/services/youversion-api";

export const GET = apiHandler({ auth: "admin" }, async ({ params }) => {
  const { setId: setIdParam } = params;
  const setId = parseInt(setIdParam, 10);

  if (isNaN(setId) || setId <= 0) {
    throw new ApiError(400, "Invalid set ID");
  }

  const result = await getCollectionsByLanguage(setId);
  return NextResponse.json(result);
});
