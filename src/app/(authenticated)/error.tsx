'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations('error');

  useEffect(() => {
    console.error("[authenticated-error-boundary] unhandled error", {
      message: error.message,
      digest: error.digest,
      stack: error.stack,
    });
  }, [error]);

  return (
    <div className="yv-shell flex min-h-[60vh] items-center justify-center py-12">
      <div className="yv-panel max-w-md w-full space-y-6 px-8 py-10 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-charcoal/10">
          <svg
            className="h-7 w-7 text-charcoal"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        </div>

        <div className="space-y-2">
          <h2 className="yv-heading-md">{t('heading')}</h2>
          <p className="text-sm leading-6 text-muted">
            {error.message || t('body')}
          </p>
          {error.digest && (
            <p className="font-mono text-xs text-muted">
              {t('errorIdPrefix')} {error.digest}
            </p>
          )}
        </div>

        <button
          type="button"
          className="yv-button-primary w-full"
          onClick={reset}
        >
          {t('tryAgain')}
        </button>
      </div>
    </div>
  );
}
