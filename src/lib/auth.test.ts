import { describe, expect, it, mock } from "bun:test";

// Mock AuthKit so importing auth.ts doesn't pull in next/headers at module load.
mock.module("@workos-inc/authkit-nextjs", () => ({
  withAuth: async () => ({ user: null }),
}));

const { isAllowedGoogleDomain, ALLOWED_DOMAINS } = await import("@/lib/auth");

describe("ALLOWED_DOMAINS", () => {
  it("includes @youversion.com", () => {
    expect(ALLOWED_DOMAINS).toContain("@youversion.com");
  });

  it("includes @uversion.com", () => {
    expect(ALLOWED_DOMAINS).toContain("@uversion.com");
  });

  it("includes @life.church", () => {
    expect(ALLOWED_DOMAINS).toContain("@life.church");
  });
});

describe("isAllowedGoogleDomain", () => {
  it("allows @youversion.com emails", () => {
    expect(isAllowedGoogleDomain("dan.luk@youversion.com")).toBe(true);
    expect(isAllowedGoogleDomain("nate.singleton@youversion.com")).toBe(true);
  });

  it("allows @uversion.com emails", () => {
    expect(isAllowedGoogleDomain("dan.luk@uversion.com")).toBe(true);
    expect(isAllowedGoogleDomain("new.hire@uversion.com")).toBe(true);
  });

  it("allows @life.church emails", () => {
    expect(isAllowedGoogleDomain("staff@life.church")).toBe(true);
    expect(isAllowedGoogleDomain("partner@life.church")).toBe(true);
  });

  it("is case-insensitive", () => {
    expect(isAllowedGoogleDomain("User@YouVersion.COM")).toBe(true);
    expect(isAllowedGoogleDomain("User@UVersion.COM")).toBe(true);
    expect(isAllowedGoogleDomain("User@Life.Church")).toBe(true);
  });

  it("rejects unrelated domains", () => {
    expect(isAllowedGoogleDomain("user@gmail.com")).toBe(false);
    expect(isAllowedGoogleDomain("user@lifechurch.tv")).toBe(false);
    expect(isAllowedGoogleDomain("user@version.com")).toBe(false);
  });

  it("rejects subdomains that aren't the allowed domains themselves", () => {
    // 'evil.youversion.com' ends with 'youversion.com' but not '@youversion.com'
    expect(isAllowedGoogleDomain("user@evil.youversion.com")).toBe(false);
    expect(isAllowedGoogleDomain("user@evil.uversion.com")).toBe(false);
    expect(isAllowedGoogleDomain("user@evil.life.church")).toBe(false);
  });

  it("rejects null and undefined", () => {
    expect(isAllowedGoogleDomain(null)).toBe(false);
    expect(isAllowedGoogleDomain(undefined)).toBe(false);
  });

  it("rejects empty string", () => {
    expect(isAllowedGoogleDomain("")).toBe(false);
  });
});

describe("domain allowlist centralization", () => {
  it("has no hand-rolled endsWith allowlist checks outside src/lib/auth.ts", async () => {
    // Why: the allowlist is centralized in src/lib/auth.ts so adding/removing a
    // domain stays a single-line change. Duplicated endsWith("@…") checks are
    // a known security-divergence vector (e.g. omitting @life.church or
    // @uversion.com from a UI gate).
    const { Glob } = await import("bun");
    const glob = new Glob("src/**/*.{ts,tsx}");
    const matches: string[] = [];
    const domains = ["@youversion.com", "@uversion.com", "@life.church"];

    for await (const file of glob.scan({ cwd: process.cwd(), absolute: true })) {
      if (file.endsWith("src/lib/auth.ts")) continue;
      if (file.endsWith("src/lib/auth.test.ts")) continue;
      const contents = await Bun.file(file).text();
      for (const domain of domains) {
        const re = new RegExp(`endsWith\\(['"\`]${domain.replace(/\./g, "\\.")}['"\`]\\)`);
        if (re.test(contents)) {
          matches.push(`${file}: endsWith("${domain}")`);
        }
      }
    }

    expect(matches).toEqual([]);
  });
});
