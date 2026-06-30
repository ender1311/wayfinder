"use client";

import { useLocale, useTranslations } from "next-intl";
import { SUPPORTED_LOCALES } from "@/i18n/locales";
import { useLocalePreference } from "@/hooks/use-locale-preference";

export function LanguageSwitcher() {
  const current = useLocale();
  const t = useTranslations("common");
  const tLocale = useTranslations("localeNames");
  const { setLocale, isUpdating } = useLocalePreference(current, {
    reconcile: true,
  });

  return (
    <label className="inline-flex items-center gap-1.5 rounded-md border border-border bg-transparent ps-2 transition focus-within:shadow-[var(--yv-focus-shadow)]">
      <span className="sr-only">{t("language")}</span>
      {/* Continent-neutral line globe (meridians only) — the universal
          language/region affordance, paired with the localized name. */}
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-4 w-4 shrink-0 text-muted"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="10" />
        <line x1="2" y1="12" x2="22" y2="12" />
        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
      </svg>
      <select
        aria-label={t("language")}
        value={current}
        disabled={isUpdating}
        onChange={(event) => setLocale(event.target.value)}
        className="border-0 bg-transparent py-1 pe-2 text-sm focus:outline-none"
      >
        {SUPPORTED_LOCALES.map((locale) => (
          <option key={locale.code} value={locale.code}>
            {tLocale(locale.code)}
          </option>
        ))}
      </select>
    </label>
  );
}
