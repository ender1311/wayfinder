import { NextResponse } from "next/server";

type CacheProfile =
  | "immutable-reference"
  | "immutable-reference-weekly"
  | "semi-static"
  | "dynamic-public"
  | "dynamic-public-fresh"
  | "database-lookup"
  | "no-cache";

const CACHE_PROFILES: Record<CacheProfile, string> = {
  "immutable-reference": "public, s-maxage=86400, stale-while-revalidate=86400",
  "immutable-reference-weekly":
    "public, s-maxage=604800, stale-while-revalidate=604800",
  "semi-static": "public, s-maxage=86400, stale-while-revalidate=604800",
  "dynamic-public": "public, s-maxage=43200, stale-while-revalidate=86400",
  "dynamic-public-fresh": "public, s-maxage=3600, stale-while-revalidate=3600",
  "database-lookup": "public, s-maxage=3600, stale-while-revalidate=86400",
  "no-cache": "private, no-store, max-age=0",
};

export function cacheHeaders(
  profile: Exclude<CacheProfile, "no-cache">,
): HeadersInit {
  return { "Cache-Control": CACHE_PROFILES[profile] };
}

export function vercelCdnCacheHeaders(
  profile: Exclude<CacheProfile, "no-cache">,
): HeadersInit {
  const cdnValue = CACHE_PROFILES[profile];
  return {
    // Keep browser/proxy caches conservative while making edge caching explicit.
    "Cache-Control": "public, max-age=0, must-revalidate",
    "CDN-Cache-Control": cdnValue,
    "Vercel-CDN-Cache-Control": cdnValue,
    "X-Wayfinder-Cache-Profile": profile,
  };
}

export function noCacheHeaders(): HeadersInit {
  return { "Cache-Control": CACHE_PROFILES["no-cache"] };
}

export function noCacheError(message: string, status: number): NextResponse {
  return NextResponse.json(
    { error: message },
    { status, headers: noCacheHeaders() },
  );
}
