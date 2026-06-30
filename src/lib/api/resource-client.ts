export async function readListResponse<T>(
  response: Response,
  key: string,
  errorFallback: string,
): Promise<T[]> {
  const data = (await response.json().catch(() => null)) as
    | (Record<string, T[]> & { error?: string })
    | null;

  if (!response.ok) {
    throw new Error(data?.error || errorFallback);
  }

  return data?.[key] ?? [];
}

export async function fetchList<T>(
  url: string,
  key: string,
  errorFallback: string,
): Promise<T[]> {
  const response = await fetch(url, { cache: "no-store" });
  return readListResponse<T>(response, key, errorFallback);
}

export async function mutateList<T>(
  url: string,
  method: "POST" | "PATCH" | "DELETE",
  body: Record<string, unknown>,
  key: string,
  errorFallback: string,
): Promise<T[]> {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return readListResponse<T>(response, key, errorFallback);
}
