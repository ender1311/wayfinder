import { describe, expect, test } from "bun:test";

import { config } from "./proxy";

describe("proxy matcher", () => {
  test("does not bypass proxy handling for the heavy /api/plans/process endpoint", () => {
    expect(config.matcher[0]).toContain("api/plans/(?!process");
  });
});
