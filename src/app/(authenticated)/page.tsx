import HomePageClient from "@/components/pages/HomePageClient";
import type { AuthUser } from "@/lib/auth-user";
import { requireAdminUser } from "@/lib/server/require-admin-user";
import { listUserVersions } from "@/lib/server/user-versions";
import type { Version } from "@/types/version";

const INITIAL_VERSIONS_TIMEOUT_MS = 2500;

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      promise,
      new Promise<T>((_resolve, reject) => {
        timeoutId = setTimeout(() => {
          reject(
            new Error(`Timed out loading initial versions after ${timeoutMs}ms`),
          );
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
}

async function loadInitialVersions(user: AuthUser): Promise<Version[]> {
  try {
    return await withTimeout(
      listUserVersions(user.uid, user.email),
      INITIAL_VERSIONS_TIMEOUT_MS,
    );
  } catch (error) {
    console.error(
      "[HomePage] Falling back to empty initial versions while loading user versions:",
      error,
    );
    return [];
  }
}

export default async function HomePage() {
  const user = await requireAdminUser();
  const initialVersions = await loadInitialVersions(user);

  return <HomePageClient user={user} initialVersions={initialVersions} />;
}
