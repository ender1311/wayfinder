'use client';

import { useState, useEffect, useMemo, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useAuth } from '@/providers/AuthProvider';

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <LoginContent />
    </Suspense>
  );
}

function LoginContent() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isLoading, setIsLoading] = useState(false);
  const t = useTranslations('login');

  const errorParam = useMemo(() => searchParams.get('error'), [searchParams]);

  useEffect(() => {
    if (!loading && user) {
      router.push('/');
    }
  }, [loading, user, router]);

  function handleSignIn() {
    setIsLoading(true);
    window.location.assign('/login/start');
  }

  if (loading) {
    return (
      <div className="yv-shell flex min-h-screen items-center py-8">
        <div className="grid w-full gap-6 lg:grid-cols-[minmax(0,1.15fr)_440px]">
          <section className="yv-panel-dark px-8 py-10 sm:px-10 sm:py-12">
            <div className="space-y-5">
              <p className="yv-kicker">{t('loadingKicker')}</p>
              <h1 className="yv-heading-xl max-w-3xl">{t('welcomeHeading')}</h1>
              <p className="yv-lead max-w-2xl">
                {t('welcomeLead')}
              </p>
            </div>
          </section>

          <section className="yv-panel flex items-center justify-center px-8 py-12">
            <div className="w-full max-w-sm space-y-6 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-border bg-ink text-off-white shadow-[var(--yv-inset-button)]">
                <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
              </div>
              <div>
                <h2 className="yv-heading-md">{t('loadingHeading')}</h2>
                <p className="mt-2 text-sm text-muted">
                  {t('loadingBody')}
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
    );
  }

  if (user) {
    return <div className="min-h-screen"></div>;
  }

  return (
    <div className="yv-shell flex min-h-screen items-center py-8">
      <div className="grid w-full gap-6 lg:grid-cols-[minmax(0,1.18fr)_460px]">
        <section className="yv-panel-dark order-2 overflow-hidden px-8 py-10 sm:px-10 sm:py-12 lg:order-1">
          <div className="relative z-10 flex h-full flex-col justify-between gap-10">
            <div className="space-y-5">
              <p className="yv-kicker">{t('kicker')}</p>
              <h1 className="yv-heading-xl max-w-3xl">
                {t('heading')}
              </h1>
              <p className="yv-lead max-w-2xl">
                {t('lead')}
              </p>
              <div className="flex flex-wrap gap-3">
                <span className="yv-pill border-off-white/15 bg-off-white/10 text-off-white/80">
                  {t('pillBranch')}
                </span>
                <span className="yv-pill border-off-white/15 bg-off-white/10 text-off-white/80">
                  {t('pillQr')}
                </span>
                <span className="yv-pill border-off-white/15 bg-off-white/10 text-off-white/80">
                  {t('pillPlans')}
                </span>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="yv-stat-card">
                <p className="yv-stat-label">{t('statDirectLabel')}</p>
                <p className="yv-stat-value">{t('statDirectValue')}</p>
                <p className="yv-stat-copy">{t('statDirectCopy')}</p>
              </div>
              <div className="yv-stat-card">
                <p className="yv-stat-label">{t('statGlobalLabel')}</p>
                <p className="yv-stat-value">{t('statGlobalValue')}</p>
                <p className="yv-stat-copy">{t('statGlobalCopy')}</p>
              </div>
              <div className="yv-stat-card">
                <p className="yv-stat-label">{t('statReadyLabel')}</p>
                <p className="yv-stat-value">{t('statReadyValue')}</p>
                <p className="yv-stat-copy">{t('statReadyCopy')}</p>
              </div>
            </div>
          </div>
        </section>

        <section className="yv-panel order-1 px-8 py-10 sm:px-10 lg:order-2">
          <div className="flex flex-col gap-8">
            <div className="order-1 space-y-3 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-border bg-ink text-off-white shadow-[var(--yv-inset-button)]">
                <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
              </div>
              <p className="yv-eyebrow">{t('eyebrow')}</p>
              <h2 className="yv-heading-md">{t('signInHeading')}</h2>
              <p className="text-sm leading-6 text-muted">
                {t.rich('accountHelp', {
                  domains: () => (
                    <span className="font-semibold text-charcoal">@youversion.com, @uversion.com, @life.church</span>
                  ),
                })}
              </p>
            </div>

            <div className="order-3 grid gap-3 sm:order-2">
              <div className="yv-panel-muted p-4">
                <p className="text-sm font-semibold text-charcoal">{t('featureTruthTitle')}</p>
                <p className="mt-1 text-sm text-muted">
                  {t('featureTruthBody')}
                </p>
              </div>

              <div className="yv-panel-muted p-4">
                <p className="text-sm font-semibold text-charcoal">{t('featureSpeedTitle')}</p>
                <p className="mt-1 text-sm text-muted">
                  {t('featureSpeedBody')}
                </p>
              </div>
            </div>

            <div className="order-2 space-y-5 sm:order-3">
          {(errorParam === 'unauthorized' || errorParam === 'AccessDenied') && (
                <div className="yv-banner yv-banner-error">
              {t('unauthorized')}
            </div>
          )}

          <button
            type="button"
            onClick={handleSignIn}
            disabled={isLoading}
                className="yv-button-primary w-full py-5 text-base"
          >
            {isLoading ? (
                  <svg className="h-5 w-5 animate-spin text-off-white" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
            ) : (
                  <svg className="h-5 w-5" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#fff" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#fff" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#fff" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#fff" />
              </svg>
            )}
            {isLoading ? t('signingIn') : t('signInButton')}
          </button>

              <p className="text-center text-xs font-medium uppercase tracking-[0.16em] text-muted">
                {t('secureAccess')}
              </p>
            </div>

            <p className="order-4 text-center text-xs text-muted">
              {t('proverbs')}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
