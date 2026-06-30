'use client';

import { useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { getLanguageName } from '@/lib/data/language-names';

/**
 * Returns a resolver that looks up a locale code's display name in the active
 * UI locale, falling back to the English value from `getLanguageName` when the
 * catalog key is absent (handles newly-added codes that haven't been translated
 * yet without throwing).
 */
export function useLanguageName(): (code: string) => string {
  const t = useTranslations('languages');

  // Memoize so the resolver identity is stable across renders and only changes
  // on locale switch (next-intl's t is stable per-locale). Consumers list this
  // in useMemo/useCallback deps and rely on that stability.
  return useCallback(
    (code: string): string => {
      // Check presence first: calling t() on a missing key throws an IntlError
      // AND reports it via next-intl's onError, flooding server logs with
      // MISSING_MESSAGE on every render for any code absent from the catalog.
      // t.has() is a side-effect-free lookup, so unknown codes fall back to the
      // English name silently.
      const key = `names.${code}` as Parameters<typeof t>[0];
      if (t.has(key)) return t(key);
      return getLanguageName(code);
    },
    [t],
  );
}
