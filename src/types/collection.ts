import type { CollectionCategory } from "@/lib/data/collections";

export interface Collection {
  id: number;
  title: string;
  slug: string;
  createdAt?: unknown;
}

export interface DiscoveredCollection {
  id: number;
  slug: string;
  title: string;
  category: CollectionCategory;
  discoveredAt?: string;
  lastAccessedAt?: string;
}
