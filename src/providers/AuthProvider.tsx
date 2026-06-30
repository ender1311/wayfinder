"use client";

import { useMemo } from "react";
import { useAuth as useAuthKit } from "@workos-inc/authkit-nextjs/components";
import { mapSessionUser, type AuthUser } from "@/lib/auth-user";
import { isDemoMode, DEMO_USER } from "@/lib/demo";

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
}

export function useAuth(): AuthContextValue {
  const { user, loading } = useAuthKit();

  return useMemo<AuthContextValue>(() => {
    if (!user) {
      // Public demo bypass: surface a synthetic admin user with no login.
      if (isDemoMode()) {
        return { user: DEMO_USER, loading: false };
      }
      return { user: null, loading };
    }
    const name =
      `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || null;
    return {
      user: mapSessionUser({
        id: user.id,
        email: user.email,
        name,
        image: user.profilePictureUrl ?? null,
      }),
      loading,
    };
  }, [user, loading]);
}

export function signInWithGoogle(): Promise<void> {
  window.location.assign("/login/start");
  return Promise.resolve();
}

export function signOutUser(): Promise<void> {
  // Sign-out mutates auth state, so it must be a POST. A GET endpoint is
  // CSRF-able (e.g. <img src="/api/auth/signout">), letting a hostile page
  // force-log-out the user. Submit a form to navigate via POST.
  const form = document.createElement("form");
  form.method = "POST";
  form.action = "/api/auth/signout";
  document.body.appendChild(form);
  form.submit();
  return Promise.resolve();
}
