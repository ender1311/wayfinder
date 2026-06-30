import { beforeEach, describe, expect, it, mock } from "bun:test";

mock.module("@/lib/server/postgres", () => ({
  getSql: mock(() => mock()),
}));

describe("getDefaultVersionsForUser", () => {
  beforeEach(() => {
    mock.restore();
  });

  it("returns the baseline version list for regular users", async () => {
    const { getDefaultVersionsForUser } = await import("./user-versions");
    const versions = getDefaultVersionsForUser("andrew.virts@youversion.com");

    expect(versions.map((version) => version.id)).toEqual([
      "1713",
      "59",
      "1",
      "1613",
      "111",
      "114",
      "116",
    ]);
  });

  it("adds the Arabic seed list for special users", async () => {
    const { getDefaultVersionsForUser } = await import("./user-versions");
    const versions = getDefaultVersionsForUser("nate.singleton@youversion.com");

    expect(versions.map((version) => version.id)).toEqual([
      "1713",
      "59",
      "1",
      "1613",
      "111",
      "114",
      "116",
      "13",
      "101",
      "3193",
      "3878",
      "3944",
      "4220",
      "2810",
      "3868",
      "4379",
    ]);
  });
});
