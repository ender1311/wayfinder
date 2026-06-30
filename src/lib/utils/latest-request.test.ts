import { describe, expect, test } from "bun:test";

import { createLatestRequestGuard } from "./latest-request";

describe("createLatestRequestGuard", () => {
  test("a lone request is current", () => {
    const guard = createLatestRequestGuard();
    const isCurrent = guard.start();
    expect(isCurrent()).toBe(true);
  });

  test("starting a newer request invalidates the older one", () => {
    const guard = createLatestRequestGuard();
    const first = guard.start();
    const second = guard.start();

    expect(first()).toBe(false);
    expect(second()).toBe(true);
  });

  test("the latest request stays current across repeated checks", () => {
    const guard = createLatestRequestGuard();
    const isCurrent = guard.start();

    expect(isCurrent()).toBe(true);
    expect(isCurrent()).toBe(true);
  });

  test("each guard instance tracks its own latest request independently", () => {
    const guardA = createLatestRequestGuard();
    const guardB = createLatestRequestGuard();

    const a = guardA.start();
    guardB.start();

    // Starting a request on guardB must not invalidate guardA's request.
    expect(a()).toBe(true);
  });
});
