import { getSql } from "@/lib/server/postgres";
import { DEFAULT_LOCALE } from "@/i18n/locales";

export interface UserPreferences {
  locale: string;
  captionsEnabled: boolean;
}

export async function getUserPreferences(uid: string): Promise<UserPreferences> {
  const rows = await getSql()<{ locale: string; captions_enabled: boolean }[]>`
    SELECT locale, captions_enabled
    FROM user_preferences
    WHERE user_id = ${uid}
  `;
  const row = rows[0];
  if (!row) {
    return { locale: DEFAULT_LOCALE, captionsEnabled: true };
  }
  return { locale: row.locale, captionsEnabled: row.captions_enabled };
}

export async function setUserLocale(uid: string, locale: string): Promise<void> {
  await getSql()`
    INSERT INTO user_preferences (user_id, locale)
    VALUES (${uid}, ${locale})
    ON CONFLICT (user_id) DO UPDATE
    SET locale = EXCLUDED.locale, updated_at = NOW()
  `;
}

export async function setUserCaptionsEnabled(uid: string, enabled: boolean): Promise<void> {
  await getSql()`
    INSERT INTO user_preferences (user_id, locale, captions_enabled)
    VALUES (${uid}, ${DEFAULT_LOCALE}, ${enabled})
    ON CONFLICT (user_id) DO UPDATE
    SET captions_enabled = EXCLUDED.captions_enabled, updated_at = NOW()
  `;
}
