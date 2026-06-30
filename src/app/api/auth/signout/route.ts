import { signOut } from "@workos-inc/authkit-nextjs";

// POST-only: sign-out mutates auth state and must not be triggerable via a
// cross-site GET (e.g. an <img> tag), which would be a CSRF logout vector.
export async function POST() {
  await signOut({ returnTo: "/login" });
}
