/**
 * Preset collections available for quick selection
 * Based on collections.json from plans_collection_browser
 */

import type { DiscoveredCollection } from "@/types/collection";

export type CollectionCategory =
  | "topics" // Prayer, Love, Hope, Fear, etc.
  | "seasons" // Christmas, Lent/Easter
  | "bible" // Psalm, James, Deuteronomy
  | "reading" // Year Long, 30 Day Challenge
  | "featured" // YouVersion Originals, Top Plans
  | "demographics" // Young Adults
  | "other"; // Uncategorized

export interface CollectionPreset {
  id: number;
  slug: string;
  title: string;
  category: CollectionCategory;
}

export const CATEGORY_LABELS: Record<CollectionCategory, string> = {
  topics: "Felt Needs & Emotions",
  seasons: "Seasons & Events",
  bible: "Bible Books",
  reading: "Reading Programs",
  featured: "Featured & Curated",
  demographics: "Demographics",
  other: "Other",
};

export const COLLECTION_PRESETS: CollectionPreset[] = [
  { id: 2, slug: "prayer", title: "Prayer", category: "topics" },
  { id: 7, slug: "forgiveness", title: "Forgiveness", category: "topics" },
  { id: 16, slug: "lenteaster", title: "Lenteaster", category: "seasons" },
  { id: 17, slug: "christmas", title: "Christmas", category: "seasons" },
  { id: 24, slug: "love", title: "Love", category: "topics" },
  { id: 27, slug: "healing", title: "Healing", category: "topics" },
  { id: 29, slug: "fear", title: "Fear", category: "topics" },
  { id: 30, slug: "stress", title: "Stress", category: "topics" },
  { id: 33, slug: "hope", title: "Hope", category: "topics" },
  { id: 35, slug: "temptation", title: "Temptation", category: "topics" },
  { id: 75, slug: "video", title: "Video", category: "other" },
  { id: 253, slug: "faith", title: "Faith", category: "topics" },
  {
    id: 353,
    slug: "encouragement",
    title: "Encouragement",
    category: "topics",
  },
  { id: 357, slug: "peace", title: "Peace", category: "topics" },
  {
    id: 358,
    slug: "young-adults",
    title: "Young Adults",
    category: "demographics",
  },
  {
    id: 361,
    slug: "biblical-study",
    title: "Biblical Study",
    category: "other",
  },
  { id: 368, slug: "psalm", title: "Psalm", category: "bible" },
  { id: 369, slug: "james", title: "James", category: "bible" },
  { id: 378, slug: "deuteronomy", title: "Deuteronomy", category: "bible" },
  {
    id: 404,
    slug: "featured-plans",
    title: "Featured Plans",
    category: "featured",
  },
  { id: 621, slug: "whole-bible", title: "Whole Bible", category: "reading" },
  {
    id: 659,
    slug: "youversion-originals",
    title: "YouVersion Originals",
    category: "featured",
  },
  {
    id: 680,
    slug: "year-long-bible-plan",
    title: "Year Long Bible Plan",
    category: "reading",
  },
  {
    id: 786,
    slug: "christmas-and-advent-plans",
    title: "Christmas And Advent Plans",
    category: "seasons",
  },
  {
    id: 837,
    slug: "email-comm-holy-week-2021",
    title: "Email Comm Holy Week 2021",
    category: "seasons",
  },
  {
    id: 871,
    slug: "email-int-year-long-plans-2021",
    title: "Email Int Year Long Plans 2021",
    category: "reading",
  },
  {
    id: 872,
    slug: "year-long-bible-plans",
    title: "Year Long Bible Plans",
    category: "reading",
  },
  {
    id: 900,
    slug: "read-through-the-bible",
    title: "Read Through The Bible",
    category: "reading",
  },
  {
    id: 911,
    slug: "through-the-new-testament",
    title: "Through The New Testament",
    category: "reading",
  },
  {
    id: 915,
    slug: "30-day-bible-challenge",
    title: "30 Day Bible Challenge",
    category: "reading",
  },
  {
    id: 916,
    slug: "top-2025-plans",
    title: "Top 2025 Plans",
    category: "featured",
  },
];

// The YouVersion API falls back to the literal slug "Unknown" when a set has
// no resolvable name (youversion-cache stores it verbatim), so treat it as missing.
export const collectionDisplayTitle = (
  title: string | undefined,
  id: number,
): string => {
  if (!title || title === "Unknown") return `Set ${id}`;
  return title;
};

// Merges DB-backed discovered collections with the hardcoded presets.
// Discovered collections come first in their given order (the API sorts them
// by last_accessed_at DESC NULLS LAST); presets not yet in the DB are appended.
export const selectMergedCollections = (
  discoveredCollections: DiscoveredCollection[],
): CollectionPreset[] => {
  const discoveredIds = new Set(discoveredCollections.map((c) => c.id));

  const merged: CollectionPreset[] = discoveredCollections.map((c) => ({
    id: c.id,
    slug: c.slug,
    title: c.title,
    category: c.category,
  }));

  for (const preset of COLLECTION_PRESETS) {
    if (!discoveredIds.has(preset.id)) {
      merged.push(preset);
    }
  }

  return merged;
};
