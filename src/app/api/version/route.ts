import { NextRequest, NextResponse } from "next/server";
import { cacheHeaders, noCacheHeaders } from "@/lib/server/cache-headers";

const VERSION_FETCH_TIMEOUT_MS = 10_000;

export async function GET(request: NextRequest) {
  const versionId = request.nextUrl.searchParams.get("id");

  if (!versionId) {
    return NextResponse.json(
      { error: "Version ID is required" },
      { status: 400, headers: noCacheHeaders() },
    );
  }

  // YouVersion version IDs are numeric. Reject anything else so the id can't
  // steer the upstream bible.com URL path/query (matches /api/plans/details).
  if (!/^\d+$/.test(versionId)) {
    return NextResponse.json(
      { error: "Version ID must be numeric" },
      { status: 400, headers: noCacheHeaders() },
    );
  }

  try {
    // Fetch the Bible page to extract version info
    const response = await fetch(
      `https://www.bible.com/bible/${versionId}/JHN.3.16`,
      {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; Wayfinder-Next/1.0)",
        },
        signal: AbortSignal.timeout(VERSION_FETCH_TIMEOUT_MS),
      },
    );

    if (!response.ok) {
      // A genuine 404 means the version ID is invalid — safe to cache the
      // negative result. A 5xx is transient upstream failure; caching it would
      // poison the CDN with a bogus "invalid" verdict for up to a day.
      if (response.status === 404) {
        return NextResponse.json(
          { error: "Invalid version ID", valid: false },
          { status: 404, headers: cacheHeaders("immutable-reference") },
        );
      }

      console.error("[version] upstream returned non-ok status", {
        versionId,
        status: response.status,
      });
      return NextResponse.json(
        { error: "Failed to validate version ID", valid: false },
        { status: 502, headers: noCacheHeaders() },
      );
    }

    const html = await response.text();

    let abbreviation = "";

    // Method 1: Extract from any URL containing /JHN.3.16.ABBR pattern
    const urlMatch = html.match(
      /bible\.com\/bible\/\d+\/JHN\.3\.16\.([A-Za-z0-9\u0600-\u06FF]+)/,
    );
    if (urlMatch) {
      abbreviation = urlMatch[1].trim();
    }

    // Method 2: Extract from title tag which has format "(ABBR)"
    if (!abbreviation) {
      const titleMatch = html.match(/\(([A-Z0-9]{2,10})\)[^<]*<\/title>/i);
      if (titleMatch) {
        abbreviation = titleMatch[1].trim();
      }
    }

    // Method 3: Look for abbreviation in JSON data
    if (!abbreviation) {
      const jsonMatch =
        html.match(/"abbreviation"\s*:\s*"([^"]+)"/i) ||
        html.match(/"local_abbreviation"\s*:\s*"([^"]+)"/i);
      if (jsonMatch) {
        abbreviation = jsonMatch[1].trim();
      }
    }

    // Upstream returned 200 but we couldn't extract an abbreviation by any
    // method. This is ambiguous (soft-404 or unexpected page shape), so we
    // cannot confirm the version is valid. Do not fabricate a name + claim
    // validity, and do not cache the unconfirmed verdict.
    if (!abbreviation) {
      console.warn("[version] 200 response with no extractable abbreviation", {
        versionId,
      });
      return NextResponse.json(
        { error: "Could not validate version ID", valid: false },
        { status: 502, headers: noCacheHeaders() },
      );
    }

    return NextResponse.json(
      { valid: true, id: versionId, name: abbreviation },
      { headers: cacheHeaders("semi-static") },
    );
  } catch (error) {
    console.error("[version] failed to validate version ID", {
      versionId,
      error,
    });
    return NextResponse.json(
      { error: "Failed to validate version ID", valid: false },
      { status: 500, headers: noCacheHeaders() },
    );
  }
}
