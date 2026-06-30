import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/server/api-handler";
import {
  getUserPreferences,
  setUserCaptionsEnabled,
  setUserLocale,
} from "@/lib/server/user-preferences";
import { updatePreferencesSchema } from "@/lib/validation/schemas";

export const GET = apiHandler({ auth: "user" }, async ({ auth }) => {
  const prefs = await getUserPreferences(auth.uid);
  return NextResponse.json(prefs, { headers: { "Cache-Control": "no-store" } });
});

export const PUT = apiHandler(
  { auth: "user", schema: updatePreferencesSchema },
  async ({ auth, body }) => {
    if (body.locale !== undefined) await setUserLocale(auth.uid, body.locale);
    if (body.captionsEnabled !== undefined) await setUserCaptionsEnabled(auth.uid, body.captionsEnabled);
    const prefs = await getUserPreferences(auth.uid);
    return NextResponse.json(prefs);
  },
);
