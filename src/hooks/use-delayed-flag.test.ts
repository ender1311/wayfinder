import { describe, expect, it } from "bun:test";
import { renderHook, waitFor } from "@testing-library/react";
import { useDelayedFlag } from "@/hooks/use-delayed-flag";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("useDelayedFlag", () => {
  it("is false initially even when active is true", () => {
    const { result } = renderHook(() => useDelayedFlag(true, 20, 40));
    expect(result.current).toBe(false);
  });

  it("becomes true after the delay elapses while active", async () => {
    const { result } = renderHook(() => useDelayedFlag(true, 20, 40));
    await waitFor(() => {
      expect(result.current).toBe(true);
    });
  });

  it("stays false when active flips off within the delay window", async () => {
    const { result, rerender } = renderHook(
      ({ active }) => useDelayedFlag(active, 30, 40),
      { initialProps: { active: true } },
    );

    await sleep(10);
    rerender({ active: false });
    await sleep(50);

    expect(result.current).toBe(false);
  });

  it("remains true for the minimum visible time after active goes false, then clears", async () => {
    const { result, rerender } = renderHook(
      ({ active }) => useDelayedFlag(active, 10, 80),
      { initialProps: { active: true } },
    );

    await waitFor(() => {
      expect(result.current).toBe(true);
    });

    rerender({ active: false });
    await sleep(20);
    expect(result.current).toBe(true);

    await waitFor(() => {
      expect(result.current).toBe(false);
    });
  });
});
