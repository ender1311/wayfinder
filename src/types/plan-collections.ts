export interface PlanCollection {
  plan_id: string;
  set_id: string;
  title: string;
  created_at?: unknown;
  updated_at?: unknown;
}

export interface PlanCollectionsResponse {
  plan_id: string;
  collections: Array<{ set_id: string; title: string }>;
}
