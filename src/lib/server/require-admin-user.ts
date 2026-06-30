import { cache } from "react";
import { redirect } from "next/navigation";
import { auth, isAllowedGoogleDomain } from "@/lib/auth";
import { mapSessionUser, type AuthUser } from "@/lib/auth-user";
import { isDemoMode, DEMO_USER } from "@/lib/demo";

export const getServerAuthUser = cache(async (): Promise<AuthUser | null> => {
  const session = await auth();
  return mapSessionUser(session?.user);
});

export const requireAdminUser = cache(async (): Promise<AuthUser> => {
  // Public demo bypass: skip login redirect and domain whitelist entirely.
  if (isDemoMode()) {
    return DEMO_USER;
  }

  const user = await getServerAuthUser();

  if (!user) {
    redirect("/login");
  }

  if (!isAllowedGoogleDomain(user.email)) {
    redirect("/login?error=unauthorized");
  }

  return user;
});
