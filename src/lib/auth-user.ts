export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

export function mapSessionUser(
  sessionUser:
    | {
        id?: string;
        name?: string | null;
        email?: string | null;
        image?: string | null;
      }
    | undefined,
): AuthUser | null {
  if (!sessionUser) {
    return null;
  }

  const uid = sessionUser.id || sessionUser.email || "";
  if (!uid) {
    return null;
  }

  return {
    uid,
    email: sessionUser.email ?? null,
    displayName: sessionUser.name ?? null,
    photoURL: sessionUser.image ?? null,
  };
}
