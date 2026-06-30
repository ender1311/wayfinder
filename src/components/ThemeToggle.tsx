'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { useTranslations } from 'next-intl';

type ThemeOption = 'light' | 'dark' | 'system';

const OPTIONS: ThemeOption[] = ['light', 'dark', 'system'];

/**
 * Compact segmented toggle for Light / Dark / System theme selection.
 * Guards against hydration mismatch by deferring rendering until after mount.
 */
export function ThemeToggle() {
  const t = useTranslations('theme');
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  // Only render after mount to avoid hydration mismatch from next-themes
  // injecting the resolved class server-side vs client-side. Setting state
  // inside an empty-dep effect is the canonical hydration guard — the ESLint
  // rule does not apply to this single-shot pattern.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  if (!mounted) {
    // Reserve space so layout does not shift on mount.
    return <div className="h-8 w-[130px]" aria-hidden="true" />;
  }

  return (
    <div
      role="group"
      aria-label={t('label')}
      className="flex items-center gap-0.5 rounded-[var(--yv-radius-pill)] border border-border bg-cream p-0.5"
    >
      {OPTIONS.map((option) => {
        const active = theme === option;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={active}
            onClick={() => setTheme(option)}
            className={`rounded-[var(--yv-radius-pill)] px-2.5 py-1 text-xs font-medium transition-all ${
              active
                ? 'bg-ink text-on-ink shadow-[var(--yv-inset-button)]'
                : 'text-muted hover:text-charcoal'
            }`}
          >
            {t(option)}
          </button>
        );
      })}
    </div>
  );
}
