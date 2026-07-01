import { withAuth } from "@workos-inc/authkit-nextjs";
import { isDemoMode } from "@/lib/demo";

export const ALLOWED_DOMAINS = [
  "@youversion.com",
  "@uversion.com",
  "@life.church",
];

export function isAllowedGoogleDomain(email?: string | null): boolean {
  const lower = email?.toLowerCase();
  return Boolean(lower && ALLOWED_DOMAINS.some((d) => lower.endsWith(d)));
}

export interface Session {
  user: {
    id: string;
    email: string;
    name: string | null;
    image: string | null;
  };
}

export async function auth(): Promise<Session | null> {
  // Public demo: return a stub session without calling withAuth (the AuthKit
  // middleware is bypassed in demo mode, so withAuth would throw).
  if (isDemoMode()) {
    return {
      user: {
        id: "demo-user",
        email: "demo@youversion.com",
        name: "Demo User",
        image: null,
      },
    };
  }

  const { user } = await withAuth();

  if (!user) {
    return null;
  }

  const name =
    `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || null;

  return {
    user: {
      id: user.id,
      email: user.email,
      name,
      image: user.profilePictureUrl ?? null,
    },
  };
}
