import { describe, expect, it } from "bun:test";
import {
  COLLECTION_PRESETS,
  selectMergedCollections,
} from "@/lib/data/collections";
import type { DiscoveredCollection } from "@/types/collection";

describe("selectMergedCollections", () => {
  it("returns all presets when nothing has been discovered", () => {
    const merged = selectMergedCollections([]);
    expect(merged).toHaveLength(COLLECTION_PRESETS.length);
    expect(merged.map((c) => c.id)).toEqual(COLLECTION_PRESETS.map((c) => c.id));
  });

  it("puts discovered collections first in their given (server-sorted) order", () => {
    const discovered: DiscoveredCollection[] = [
      { id: 357, slug: "peace", title: "Peace", category: "topics" },
      { id: 2, slug: "prayer", title: "Prayer", category: "topics" },
    ];

    const merged = selectMergedCollections(discovered);

    expect(merged[0].id).toBe(357);
    expect(merged[1].id).toBe(2);
  });

  it("appends presets not present in the discovered list without duplicating", () => {
    const discovered: DiscoveredCollection[] = [
      { id: 2, slug: "prayer", title: "Prayer", category: "topics" },
    ];

    const merged = selectMergedCollections(discovered);
    const idCounts = merged.reduce<Record<number, number>>((acc, c) => {
      acc[c.id] = (acc[c.id] ?? 0) + 1;
      return acc;
    }, {});

    expect(merged).toHaveLength(COLLECTION_PRESETS.length);
    expect(idCounts[2]).toBe(1);
  });

  it("includes a discovered collection that is not a preset", () => {
    const discovered: DiscoveredCollection[] = [
      { id: 99999, slug: "custom", title: "Custom", category: "other" },
    ];

    const merged = selectMergedCollections(discovered);

    expect(merged).toHaveLength(COLLECTION_PRESETS.length + 1);
    expect(merged[0]).toEqual({
      id: 99999,
      slug: "custom",
      title: "Custom",
      category: "other",
    });
  });

  it("preserves the discovered collection's slug/title/category over the preset", () => {
    const discovered: DiscoveredCollection[] = [
      { id: 2, slug: "prayer-v2", title: "Prayer Updated", category: "bible" },
    ];

    const merged = selectMergedCollections(discovered);

    expect(merged[0]).toEqual({
      id: 2,
      slug: "prayer-v2",
      title: "Prayer Updated",
      category: "bible",
    });
  });
});
