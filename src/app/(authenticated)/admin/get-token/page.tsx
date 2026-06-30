'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useAuth } from '@/providers/AuthProvider';
import { PageHero } from '@/components/PageHero';

export default function SessionInfoPage() {
  const { user, loading } = useAuth();
  const t = useTranslations('admin');

  return (
    <div className="container mx-auto max-w-4xl p-8">
      <div className="mb-8">
        <PageHero
          eyebrow={t('token.eyebrow')}
          title={t('token.title')}
          description={t('token.description')}
        />
      </div>

      {loading ? (
        <div className="rounded-[var(--yv-radius-card)] border border-border bg-cream p-8 text-center">
          <p className="text-muted">{t('token.loading')}</p>
        </div>
      ) : !user ? (
        <div className="rounded-[var(--yv-radius-card)] border border-orange-20 bg-orange-10 p-6">
          <p className="mb-4 text-orange-40">
            {t('token.signInPrompt')}
          </p>
          <Link
            href="/"
            className="inline-block rounded-[var(--yv-radius-standard)] bg-ink px-4 py-2 text-sm font-normal text-off-white shadow-[var(--yv-inset-button)] hover:opacity-90"
          >
            {t('token.goHome')}
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="rounded-[var(--yv-radius-card)] border border-border bg-cream p-6">
            <h2 className="mb-4 text-lg font-semibold text-charcoal">{t('token.signedInAs')}</h2>
            <div className="space-y-2">
              <p className="text-charcoal">
                <span className="font-medium">{t('token.emailLabel')}</span> {user.email}
              </p>
              <p className="text-charcoal">
                <span className="font-medium">{t('token.userIdLabel')}</span> {user.uid}
              </p>
            </div>
          </div>

          <div className="rounded-[var(--yv-radius-card)] border border-blue-10 bg-blue-10 p-6">
            <h2 className="mb-4 text-lg font-semibold text-blue-30">{t('token.whatChangedHeading')}</h2>
            <div className="space-y-3 text-sm text-blue-30">
              <p>{t('token.changeNote1')}</p>
              <p>{t('token.changeNote2')}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
