"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchList } from "@/lib/api/resource-client";
import type { DiscoveredCollection } from "@/types/collection";

const masterCollectionsQueryKey = ["master-collections"] as const;
const MASTER_COLLECTIONS_URL = "/api/master-collections";
const MASTER_COLLECTIONS_REQUEST_FAILED = "Master collections request failed";

export function fetchMasterCollections(): Promise<DiscoveredCollection[]> {
  return fetchList<DiscoveredCollection>(
    MASTER_COLLECTIONS_URL,
    "collections",
    MASTER_COLLECTIONS_REQUEST_FAILED,
  );
}

export function useMasterCollections(
  initialDiscovered: DiscoveredCollection[] = [],
) {
  const query = useQuery({
    queryKey: masterCollectionsQueryKey,
    queryFn: fetchMasterCollections,
    initialData: initialDiscovered,
  });

  return {
    discovered: query.data ?? initialDiscovered,
    isLoading: query.isLoading,
  };
}
