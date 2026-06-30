import { ApiError } from "@/lib/server/api-auth";
import { auth, isAllowedGoogleDomain } from "@/lib/auth";

export interface AuthenticatedAdmin {
  uid: string;
  email: string;
}

/**
 * Verify that the user is an admin (has a YouVersion email address)
 */
export async function verifyAdminAuth(): Promise<AuthenticatedAdmin> {
  const session = await auth();
  const email = session?.user?.email?.toLowerCase();
  const uid = session?.user?.id;

  if (!uid || !email) {
    throw new ApiError(401, "Missing authentication session.");
  }

  if (!isAllowedGoogleDomain(email)) {
    throw new ApiError(
      403,
      "Unauthorized: Only YouVersion email addresses are allowed.",
    );
  }

  return { uid, email };
}

/**
 * Get the session user for user-scoped routes. Requires an authenticated
 * session AND an allowed email domain — the domain allowlist is the membership
 * boundary for this internal tool, so it is enforced here as defense in depth
 * rather than relying on the post-callback sign-out as the only gate.
 */
export async function getSessionUser(): Promise<AuthenticatedAdmin> {
  const session = await auth();
  const email = session?.user?.email?.toLowerCase() ?? "";
  const uid = session?.user?.id;

  if (!uid) {
    throw new ApiError(401, "Authentication required for user-scoped data.");
  }

  if (!isAllowedGoogleDomain(email)) {
    throw new ApiError(
      403,
      "Unauthorized: Only YouVersion email addresses are allowed.",
    );
  }

  return { uid, email };
}
