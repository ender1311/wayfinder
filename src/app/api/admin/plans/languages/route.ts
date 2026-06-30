import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/server/api-handler";
import { getLanguageTags } from "@/lib/services/youversion-api";
import { LANGUAGE_SETS } from "@/lib/data/language-sets";

export const GET = apiHandler({ auth: "admin" }, async () => {
  const languageTags = await getLanguageTags();

  return NextResponse.json({
    language_tags: languageTags,
    language_sets: LANGUAGE_SETS,
  });
});
