/**
 * Source of link creation for history display
 */
export type SavedLinkSource =
  | "home"
  | "plan"
  | "collection"
  | "prayer-builder";

/**
 * Saved link record stored in Firestore at users/{uid}/links/{docId}
 */
export interface SavedLink {
  id: string;
  branchUrl: string;
  branchLinkId: string | null;
  fallbackUrl: string;
  campaign: string;
  channel?: string;
  feature?: string;
  tags?: string[];
  data?: Record<string, unknown>;
  source: SavedLinkSource;
  title?: string;
  createdAt?: unknown;
}

/**
 * Input for creating a saved link (omit id, createdAt)
 */
export type SavedLinkCreate = Omit<SavedLink, "id" | "createdAt">;

/**
 * Firestore document shape (id comes from doc.id)
 */
export interface SavedLinkDoc {
  branchUrl: string;
  branchLinkId: string | null;
  fallbackUrl: string;
  campaign: string;
  channel?: string;
  feature?: string;
  tags?: string[];
  data?: Record<string, unknown>;
  source: SavedLinkSource;
  title?: string;
  createdAt?: unknown;
}

/**
 * Request params for analytics API
 */
export interface AnalyticsRequest {
  linkId: string;
  startDate: string;
  endDate: string;
}

/**
 * Normalized metrics returned to the client
 */
export interface LinkAnalytics {
  linkId: string;
  branchLinkId: string | null;
  startDate: string;
  endDate: string;
  clicks: number;
}

/**
 * Raw Branch analytics result item
 */
export interface BranchAnalyticsResultItem {
  result: Record<string, unknown>;
  timestamp?: string;
}

/**
 * Raw Branch analytics API response
 */
export interface BranchAnalyticsResponse {
  results?: BranchAnalyticsResultItem[];
  paging?: { total_count?: number };
}
