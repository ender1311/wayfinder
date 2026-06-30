import { NextResponse } from "next/server";
import { getLanguageTagsCached } from "@/lib/services/youversion-api";
import { LANGUAGE_SETS } from "@/lib/data/language-sets";
import {
  noCacheError,
  vercelCdnCacheHeaders,
} from "@/lib/server/cache-headers";

export async function GET() {
  try {
    const languageTags = await getLanguageTagsCached();

    return NextResponse.json(
      { language_tags: languageTags, language_sets: LANGUAGE_SETS },
      { headers: vercelCdnCacheHeaders("immutable-reference-weekly") },
    );
  } catch (error) {
    console.error("Error fetching Braze languages:", error);
    return noCacheError("Failed to fetch languages", 500);
  }
}
