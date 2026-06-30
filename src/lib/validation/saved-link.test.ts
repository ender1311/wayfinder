import { describe, expect, test } from "bun:test";
import { savedLinkCreateInputSchema } from "./saved-link";

describe("savedLinkCreateInputSchema — data field bounds (L4)", () => {
  const validBase = {
    branchUrl: "https://bnc.lt/abc123",
    fallbackUrl: "https://www.bible.com/reading-plans/1",
    campaign: "test-campaign",
    source: "home" as const,
  };

  test("accepts normal UTM/branch metadata", () => {
    const result = savedLinkCreateInputSchema.safeParse({
      ...validBase,
      data: { utm_source: "email", count: 42, active: true, nothing: null },
    });
    expect(result.success).toBe(true);
  });

  test("accepts omitted data field", () => {
    expect(savedLinkCreateInputSchema.safeParse(validBase).success).toBe(true);
  });

  test("rejects nested object values (non-primitive)", () => {
    const result = savedLinkCreateInputSchema.safeParse({
      ...validBase,
      data: { meta: { nested: true } },
    });
    expect(result.success).toBe(false);
  });

  test("rejects array values (non-primitive)", () => {
    const result = savedLinkCreateInputSchema.safeParse({
      ...validBase,
      data: { tags: ["a", "b"] },
    });
    expect(result.success).toBe(false);
  });

  test("rejects data with more than 50 keys", () => {
    const tooManyKeys = Object.fromEntries(
      Array.from({ length: 51 }, (_, i) => [`k${i}`, "v"]),
    );
    const result = savedLinkCreateInputSchema.safeParse({
      ...validBase,
      data: tooManyKeys,
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toMatch(/50 keys/);
  });

  test("rejects data whose serialized size exceeds 10 000 characters", () => {
    const bigData = { payload: "x".repeat(10_001) };
    const result = savedLinkCreateInputSchema.safeParse({
      ...validBase,
      data: bigData,
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toMatch(/10 000/);
  });

  test("accepts data with exactly 50 keys (boundary)", () => {
    const exactly50 = Object.fromEntries(
      Array.from({ length: 50 }, (_, i) => [`k${i}`, "v"]),
    );
    const result = savedLinkCreateInputSchema.safeParse({
      ...validBase,
      data: exactly50,
    });
    expect(result.success).toBe(true);
  });
});
