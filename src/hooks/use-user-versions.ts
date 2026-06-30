"use client";

import { useState } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { fetchList, mutateList } from "@/lib/api/resource-client";
import type { Version } from "@/types/version";

const userVersionsQueryKey = ["user-versions"] as const;
const USER_VERSIONS_URL = "/api/user/versions";
const VERSIONS_REQUEST_FAILED = "Versions request failed";

function fetchUserVersions(): Promise<Version[]> {
  return fetchList<Version>(USER_VERSIONS_URL, "versions", VERSIONS_REQUEST_FAILED);
}

function mutateVersions(
  method: "POST" | "PATCH" | "DELETE",
  body: Record<string, unknown>,
): Promise<Version[]> {
  return mutateList<Version>(
    USER_VERSIONS_URL,
    method,
    body,
    "versions",
    VERSIONS_REQUEST_FAILED,
  );
}

export async function fetchVersionInfo(
  versionId: string,
): Promise<{ valid: boolean; name?: string; error?: string }> {
  try {
    const response = await fetch(
      `/api/version?id=${encodeURIComponent(versionId)}`,
    );
    const data = await response.json();

    if (response.ok && data.valid) {
      return { valid: true, name: data.name };
    }

    return { valid: false, error: data.error || "Invalid version ID" };
  } catch {
    return { valid: false, error: "Could not validate version ID" };
  }
}

export function useUserVersions(initialVersions: Version[]) {
  const queryClient = useQueryClient();
  const [mountedAt] = useState(() => Date.now());

  const query = useQuery({
    queryKey: userVersionsQueryKey,
    queryFn: fetchUserVersions,
    initialData: initialVersions,
    initialDataUpdatedAt: mountedAt,
  });

  const setVersions = (versions: Version[]) => {
    queryClient.setQueryData(userVersionsQueryKey, versions);
  };

  const addVersionMutation = useMutation({
    mutationFn: (version: Omit<Version, "createdAt">) =>
      mutateVersions("POST", version),
    onSuccess: setVersions,
  });

  const updateVersionMutation = useMutation({
    mutationFn: ({
      versionId,
      data,
    }: {
      versionId: string;
      data: { name: string };
    }) => mutateVersions("PATCH", { id: versionId, name: data.name }),
    onSuccess: setVersions,
  });

  const deleteVersionMutation = useMutation({
    mutationFn: (versionId: string) => mutateVersions("DELETE", { id: versionId }),
    onSuccess: setVersions,
  });

  return {
    versions: query.data ?? initialVersions,
    isLoading: query.isLoading,
    addVersion: async (version: Omit<Version, "createdAt">) => {
      await addVersionMutation.mutateAsync(version);
    },
    updateVersion: async (versionId: string, data: { name: string }) => {
      await updateVersionMutation.mutateAsync({ versionId, data });
    },
    deleteVersion: async (versionId: string) => {
      await deleteVersionMutation.mutateAsync(versionId);
    },
    fetchVersionInfo,
  };
}
