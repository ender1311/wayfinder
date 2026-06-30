import { describe, expect, test } from "bun:test";

import { determineRateLimitTier, getClientIp, getRateLimiter } from "./rate-limiter";

describe("determineRateLimitTier", () => {
  test("/api/admin/foo + authenticated → 'authenticated'", () => {
    expect(determineRateLimitTier("/api/admin/foo", true)).toBe("authenticated");
  });

  test("/api/admin/foo + unauthenticated → 'default'", () => {
    expect(determineRateLimitTier("/api/admin/foo", false)).toBe("default");
  });

  test("/api/plans/process + unauthenticated → 'heavy'", () => {
    expect(determineRateLimitTier("/api/plans/process", false)).toBe("heavy");
  });

  test("/api/branch + unauthenticated → 'branch'", () => {
    expect(determineRateLimitTier("/api/branch", false)).toBe("branch");
  });

  test("/api/branch/analytics + unauthenticated → 'branch'", () => {
    expect(determineRateLimitTier("/api/branch/analytics", false)).toBe("branch");
  });

  test("/api/user/versions + unauthenticated → 'default'", () => {
    expect(determineRateLimitTier("/api/user/versions", false)).toBe("default");
  });

  test("/other + unauthenticated → 'default'", () => {
    expect(determineRateLimitTier("/other", false)).toBe("default");
  });
});

describe("getClientIp", () => {
  test("prefers x-real-ip, which the trusted edge sets and clients cannot forge", () => {
    const request = new Request("http://localhost/", {
      headers: {
        "x-forwarded-for": "1.2.3.4, 9.9.9.9",
        "x-real-ip": "9.9.9.9",
      },
    });
    expect(getClientIp(request)).toBe("9.9.9.9");
  });

  test("uses the right-most x-forwarded-for hop, not the client-controlled left-most", () => {
    const request = new Request("http://localhost/", {
      headers: { "x-forwarded-for": "1.2.3.4, 5.6.7.8" },
    });
    expect(getClientIp(request)).toBe("5.6.7.8");
  });

  test("returns the single x-forwarded-for value when there is one hop", () => {
    const request = new Request("http://localhost/", {
      headers: { "x-forwarded-for": "1.2.3.4" },
    });
    expect(getClientIp(request)).toBe("1.2.3.4");
  });

  test("returns 'unknown' when no IP headers are present", () => {
    const request = new Request("http://localhost/");
    expect(getClientIp(request)).toBe("unknown");
  });
});

describe("getRateLimiter", () => {
  test.each(["default", "heavy", "branch", "authenticated"] as const)(
    "returns a limiter with a consume method for tier '%s'",
    (tier) => {
      const limiter = getRateLimiter(tier);
      expect(typeof limiter.consume).toBe("function");
    },
  );
});
