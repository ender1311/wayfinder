import { describe, expect, test } from "bun:test";
import { canCreateBranchLink } from "./branch";

describe("canCreateBranchLink", () => {
  test("true when both fallbackUrl and campaign are present", () => {
    expect(
      canCreateBranchLink({
        fallbackUrl: "https://www.bible.com/JHN.3.16",
        campaign: "2026-04-easter",
      }),
    ).toBe(true);
  });

  test("false when fallbackUrl is empty", () => {
    expect(
      canCreateBranchLink({ fallbackUrl: "", campaign: "2026-04-easter" }),
    ).toBe(false);
  });

  test("false when campaign is empty", () => {
    expect(
      canCreateBranchLink({
        fallbackUrl: "https://www.bible.com/JHN.3.16",
        campaign: "",
      }),
    ).toBe(false);
  });

  test("false when campaign is only whitespace", () => {
    expect(
      canCreateBranchLink({
        fallbackUrl: "https://www.bible.com/JHN.3.16",
        campaign: "   ",
      }),
    ).toBe(false);
  });
});
