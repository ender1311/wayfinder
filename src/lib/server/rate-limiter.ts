import { RateLimiterMemory } from "rate-limiter-flexible";

export type RateLimitTier =
  | "default"
  | "heavy"
  | "branch"
  | "authenticated";

interface RateLimiterConfig {
  points: number;
  duration: number;
}

const configs: Record<RateLimitTier, RateLimiterConfig> = {
  default: { points: 100, duration: 60 },
  heavy: { points: 10, duration: 60 },
  branch: { points: 30, duration: 60 },
  authenticated: { points: 10000, duration: 60 },
};

const limiters: Record<RateLimitTier, RateLimiterMemory> = {
  default: new RateLimiterMemory(configs.default),
  heavy: new RateLimiterMemory(configs.heavy),
  branch: new RateLimiterMemory(configs.branch),
  authenticated: new RateLimiterMemory(configs.authenticated),
};

export function getRateLimiter(tier: RateLimitTier): RateLimiterMemory {
  return limiters[tier];
}

export function getClientIp(request: Request): string {
  // x-real-ip is stamped by our trusted edge (Vercel) with the real connecting
  // client and is not settable by the caller, so it's the safest bucket key.
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  // Fall back to x-forwarded-for. A client can prepend arbitrary spoofed entries
  // to the left, so the trustworthy hop is the right-most one appended by our
  // own proxy. Keying on the left-most would let an attacker rotate fake IPs to
  // dodge the rate limiter.
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const hops = forwarded
      .split(",")
      .map((hop) => hop.trim())
      .filter(Boolean);
    if (hops.length > 0) {
      return hops[hops.length - 1];
    }
  }

  return "unknown";
}

export function determineRateLimitTier(
  pathname: string,
  isAuthenticated: boolean,
): RateLimitTier {
  // Authenticated admin API endpoints use authenticated tier.
  if (isAuthenticated && pathname.startsWith("/api/admin/")) {
    return "authenticated";
  }

  // Process endpoint is resource-intensive
  if (pathname === "/api/plans/process") {
    return "heavy";
  }

  // Branch.io endpoints have medium limits
  if (pathname.startsWith("/api/branch")) {
    return "branch";
  }

  // Default for all other API endpoints
  if (pathname.startsWith("/api/")) {
    return "default";
  }

  return "default";
}
