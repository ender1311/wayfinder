import { NextRequest, NextResponse, type NextFetchEvent } from "next/server";
import { authkitProxy } from "@workos-inc/authkit-nextjs";
import {
  getClientIp,
  determineRateLimitTier,
  getRateLimiter,
} from "@/lib/server/rate-limiter";
import { timingSafeEqualStrings } from "@/lib/security/constant-time";

// Public demo: skip WorkOS entirely. Evaluated at module load so authkitProxy()
// (which requires WorkOS env at construction) is never called in demo mode.
const DEMO = process.env.DEMO_MODE === "true";
const authProxy = DEMO ? null : authkitProxy();

export default async function proxy(
  request: NextRequest,
  event: NextFetchEvent,
) {
  if (DEMO || !authProxy) {
    return NextResponse.next();
  }

  const { pathname } = request.nextUrl;

  // Only apply rate limiting to API routes
  if (pathname.startsWith("/api/")) {
    const clientIp = getClientIp(request);

    // Check if request has valid API key for admin routes
    const adminApiKey = process.env.ADMIN_API_KEY;
    const authHeader = request.headers.get("Authorization");
    const bearerToken = authHeader?.startsWith("Bearer ")
      ? authHeader.replace("Bearer ", "")
      : undefined;
    const apiKey = request.headers.get("X-API-Key") || bearerToken;
    const hasValidApiKey =
      Boolean(adminApiKey) &&
      Boolean(apiKey) &&
      timingSafeEqualStrings(apiKey as string, adminApiKey as string);

    // Only a verified API key elevates the rate-limit tier. Mere presence of a
    // session cookie is forgeable — an attacker could set any `wos-session`
    // value to jump from 100/min to 10000/min on admin routes. The cookie's
    // validity can't be checked here (the unseal helper isn't exported), and
    // route handlers still enforce the real authorization check regardless.
    const isAuthenticated = hasValidApiKey;
    const tier = determineRateLimitTier(pathname, isAuthenticated);
    const limiter = getRateLimiter(tier);

    try {
      await limiter.consume(clientIp);
    } catch (rateLimiterRes) {
      const rateLimitError = rateLimiterRes as { msBeforeNext?: number };
      const retryAfterMs =
        typeof rateLimitError?.msBeforeNext === "number"
          ? rateLimitError.msBeforeNext
          : 60000;
      const retryAfter = Math.round(retryAfterMs / 1000) || 60;

      return NextResponse.json(
        {
          error: "Too Many Requests",
          retryAfter,
          message: "Rate limit exceeded. Please try again later.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(retryAfter),
          },
        },
      );
    }
  }

  // Delegate to AuthKit so session cookies are refreshed on every request
  return authProxy(request, event);
}

export const config = {
  // Public Braze delivery routes are CDN-cached and intentionally bypass proxy
  // so cache hits do not spend request-time compute on middleware.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api/braze/plans|api/plans/(?!process)).*)",
  ],
};
