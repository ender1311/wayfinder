import type { AuthUser } from "@/lib/auth-user";

/**
 * Public demo bypass. When enabled, the app is fully usable with no login.
 *
 * DEMO_MODE is read server-side. NEXT_PUBLIC_DEMO_MODE is the client-visible
 * mirror (browser code cannot read DEMO_MODE), used by the client auth hook so
 * admin-only UI shows without a WorkOS session.
 */
export function isDemoMode(): boolean {
  return (
    process.env.DEMO_MODE === "true" ||
    process.env.NEXT_PUBLIC_DEMO_MODE === "true"
  );
}

/**
 * Synthetic admin user returned during demo mode. The @youversion.com email
 * makes it pass the domain whitelist (isAllowedGoogleDomain), so all features
 * are visible.
 */
export const DEMO_USER: AuthUser = {
  uid: "demo-user",
  email: "demo@youversion.com",
  displayName: "Demo User",
  photoURL: null,
};
