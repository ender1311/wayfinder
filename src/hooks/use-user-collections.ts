"use client";

import { useState } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { fetchList, mutateList } from "@/lib/api/resource-client";
import type { Collection } from "@/types/collection";

const userCollectionsQueryKey = ["user-collections"] as const;
const USER_COLLECTIONS_URL = "/api/user/collections";
const COLLECTIONS_REQUEST_FAILED = "Collections request failed";

function fetchUserCollections(): Promise<Collection[]> {
  return fetchList<Collection>(
    USER_COLLECTIONS_URL,
    "collections",
    COLLECTIONS_REQUEST_FAILED,
  );
}

function mutateCollections(
  method: "POST" | "PATCH" | "DELETE",
  body: Record<string, unknown>,
): Promise<Collection[]> {
  return mutateList<Collection>(
    USER_COLLECTIONS_URL,
    method,
    body,
    "collections",
    COLLECTIONS_REQUEST_FAILED,
  );
}

export async function fetchCollectionInfo(setId: number): Promise<{
  valid: boolean;
  title?: string;
  slug?: string;
  error?: string;
}> {
  try {
    const response = await fetch(`/api/plans/collections/validate/${setId}`);
    const data = await response.json();

    if (response.ok && data.valid && data.slug) {
      return { valid: true, title: data.slug, slug: data.slug };
    }

    return { valid: false, error: data.error || "Invalid collection ID" };
  } catch {
    return { valid: false, error: "Could not validate collection ID" };
  }
}

export function useUserCollections(initialCollections: Collection[]) {
  const queryClient = useQueryClient();
  const [mountedAt] = useState(() => Date.now());

  const query = useQuery({
    queryKey: userCollectionsQueryKey,
    queryFn: fetchUserCollections,
    initialData: initialCollections,
    initialDataUpdatedAt: mountedAt,
  });

  const setCollections = (collections: Collection[]) => {
    queryClient.setQueryData(userCollectionsQueryKey, collections);
  };

  const addCollectionMutation = useMutation({
    mutationFn: (collection: Omit<Collection, "createdAt">) =>
      mutateCollections("POST", collection),
    onSuccess: setCollections,
  });

  const updateCollectionMutation = useMutation({
    mutationFn: ({
      collectionId,
      data,
    }: {
      collectionId: number;
      data: { title: string };
    }) => mutateCollections("PATCH", { id: collectionId, title: data.title }),
    onSuccess: setCollections,
  });

  const deleteCollectionMutation = useMutation({
    mutationFn: (collectionId: number) =>
      mutateCollections("DELETE", { id: collectionId }),
    onSuccess: setCollections,
  });

  return {
    collections: query.data ?? initialCollections,
    isLoading: query.isLoading,
    addCollection: async (collection: Omit<Collection, "createdAt">) => {
      await addCollectionMutation.mutateAsync(collection);
    },
    updateCollection: async (collectionId: number, data: { title: string }) => {
      await updateCollectionMutation.mutateAsync({ collectionId, data });
    },
    deleteCollection: async (collectionId: number) => {
      await deleteCollectionMutation.mutateAsync(collectionId);
    },
    fetchCollectionInfo,
  };
}
