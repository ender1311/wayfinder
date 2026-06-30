import { describe, expect, test } from "bun:test";

import { timingSafeEqualStrings } from "./constant-time";

describe("timingSafeEqualStrings", () => {
  test("returns true for identical strings", () => {
    expect(timingSafeEqualStrings("secret-key", "secret-key")).toBe(true);
  });

  test("returns false for different strings of equal length", () => {
    expect(timingSafeEqualStrings("secret-key", "secret-kez")).toBe(false);
  });

  test("returns false for different-length strings without throwing", () => {
    expect(timingSafeEqualStrings("short", "a-much-longer-value")).toBe(false);
  });

  test("returns false when either side is empty", () => {
    expect(timingSafeEqualStrings("", "secret")).toBe(false);
    expect(timingSafeEqualStrings("secret", "")).toBe(false);
  });
});
