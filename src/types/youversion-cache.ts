/**
 * Type definitions for YouVersion API cache documents stored in Firestore
 */

export interface CachedConfiguration {
  languageTags: string[];
  cachedAt: number; // Unix timestamp in milliseconds
}

export interface CachedCollectionMetadata {
  setId: string;
  slug: string;
  collections: Record<string, number[]>; // languageTag -> collection IDs
  cachedAt: number;
}

export interface CachedPlan {
  id: string;
  rating: number;
  url: string;
  title?: string;
  description?: string;
  days?: number;
  publisher?: string;
}

export interface CachedPlans {
  setId: string;
  languageTag: string;
  plans: CachedPlan[];
  cachedAt: number;
}

export interface CachedPlanDetails {
  planId: string;
  publisher: string | null;
  totalDays: number | null;
  cachedAt: number;
}

export interface CacheTTLConfig {
  configuration: number; // Days
  collectionMetadata: number;
  plans: number;
  planDetails: number;
}

export const DEFAULT_TTL: CacheTTLConfig = {
  configuration: 30,
  collectionMetadata: 30,
  plans: 30,
  planDetails: 30,
};
