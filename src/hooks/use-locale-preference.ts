"use client";

import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { SUPPORTED_LOCALES } from "@/i18n/locales";

const LOCALE_PREFERENCE_KEY = ["locale-preference"] as const;
const PREFERENCES_URL = "/api/user/preferences";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export interface LocalePreference {
  locale: string;
  captionsEnabled: boolean;
}

async function fetchPreference(): Promise<LocalePreference> {
  const res = await fetch(PREFERENCES_URL);
  if (!res.ok) throw new Error("Preference request failed");
  return res.json();
}

async function putLocale(locale: string): Promise<LocalePreference> {
  const res = await fetch(PREFERENCES_URL, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ locale }),
  });
  if (!res.ok) throw new Error("Preference update failed");
  return res.json();
}

async function putCaptionsEnabled(enabled: boolean): Promise<LocalePreference> {
  const res = await fetch(PREFERENCES_URL, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ captionsEnabled: enabled }),
  });
  if (!res.ok) throw new Error("Preference update failed");
  return res.json();
}

export function useLocalePreference(
  initialLocale: string,
  options?: { reconcile?: boolean },
) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: LOCALE_PREFERENCE_KEY,
    queryFn: fetchPreference,
    initialData: { locale: initialLocale, captionsEnabled: true },
  });

  // Apply the account's saved locale on devices that have no explicit cookie
  // choice yet. On a fresh device, SSR falls back to Accept-Language, but the
  // user's persisted preference should win. Gated behind `reconcile` so only
  // one global consumer (the LanguageSwitcher) runs it.
  const savedLocale = query.data?.locale;
  useEffect(() => {
    if (!options?.reconcile || !savedLocale || savedLocale === initialLocale) {
      return;
    }
    if (!SUPPORTED_LOCALES.some((l) => l.code === savedLocale)) return;
    const hasExplicitCookie = document.cookie
      .split("; ")
      .some((c) => c.startsWith("NEXT_LOCALE="));
    if (hasExplicitCookie) return;
    document.cookie = `NEXT_LOCALE=${savedLocale}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
    router.refresh();
  }, [options?.reconcile, savedLocale, initialLocale, router]);

  const localeMutation = useMutation({
    mutationFn: putLocale,
    onSuccess: (prefs) => {
      queryClient.setQueryData(LOCALE_PREFERENCE_KEY, prefs);
      document.cookie = `NEXT_LOCALE=${prefs.locale}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
      router.refresh();
    },
  });

  const captionsMutation = useMutation({
    mutationFn: putCaptionsEnabled,
    onSuccess: (prefs) => {
      queryClient.setQueryData(LOCALE_PREFERENCE_KEY, prefs);
    },
  });

  return {
    locale: query.data?.locale ?? initialLocale,
    captionsEnabled: query.data?.captionsEnabled ?? true,
    isUpdating: localeMutation.isPending || captionsMutation.isPending,
    setLocale: async (locale: string) => {
      await localeMutation.mutateAsync(locale);
    },
    setCaptionsEnabled: async (enabled: boolean) => {
      await captionsMutation.mutateAsync(enabled);
    },
  };
}
