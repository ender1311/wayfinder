'use client';

import { useState, useEffect, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { useDeeplinkModal } from '@/hooks/use-deeplink-modal';
import type { AuthUser } from '@/lib/auth-user';
import { useLanguageName } from '@/hooks/use-language-name';
import DeeplinkModal from './DeeplinkModal';

export interface Plan {
  id: string;
  rating: number;
  url: string;
  title?: string;
  description?: string;
  days?: number;
  publisher?: string;
}

interface PlanDetailsModalProps {
  plan: Plan;
  language: string;
  slug: string;
  setId: number;
  user: AuthUser;
  onClose: () => void;
}

const MAX_PUBLISHER_FETCH_ATTEMPTS = 10;

export default function PlanDetailsModal({
  plan,
  language,
  slug,
  setId,
  user,
  onClose,
}: PlanDetailsModalProps) {
  const [fetchedPublisher, setFetchedPublisher] = useState<string | undefined>();
  const [publisherFetchFailed, setPublisherFetchFailed] = useState(false);
  const [fetchAttempts, setFetchAttempts] = useState(0);
  const [prevPlanId, setPrevPlanId] = useState(plan.id);

  // Reset fetch state when plan changes (React-recommended "adjust state during render" pattern)
  if (plan.id !== prevPlanId) {
    setPrevPlanId(plan.id);
    setFetchedPublisher(undefined);
    setPublisherFetchFailed(false);
    setFetchAttempts(0);
  }

  const publisher = plan.publisher ?? fetchedPublisher;
  const loadingPublisher = !plan.publisher && !fetchedPublisher && !publisherFetchFailed;

  // Fetch publisher — all setState in async callbacks only
  useEffect(() => {
    if (plan.publisher || fetchedPublisher || publisherFetchFailed) return;
    if (fetchAttempts >= MAX_PUBLISHER_FETCH_ATTEMPTS) return;

    let cancelled = false;

    fetch(`/api/plans/details/${plan.id}`)
      .then((response) => {
        if (cancelled) return null;
        if (response.ok) return response.json();
        throw new Error(`HTTP ${response.status}`);
      })
      .then((details: { publisher?: string } | null) => {
        if (cancelled || !details) return;
        if (details.publisher) {
          setFetchedPublisher(details.publisher);
        } else if (fetchAttempts + 1 >= MAX_PUBLISHER_FETCH_ATTEMPTS) {
          setPublisherFetchFailed(true);
        } else {
          setFetchAttempts((prev) => prev + 1);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        console.error('Failed to fetch publisher:', err);
        if (fetchAttempts + 1 >= MAX_PUBLISHER_FETCH_ATTEMPTS) {
          setPublisherFetchFailed(true);
        } else {
          setFetchAttempts((prev) => prev + 1);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [plan.id, plan.publisher, fetchedPublisher, publisherFetchFailed, fetchAttempts]);

  const config = useMemo(
    () => ({
      primaryUrl: plan.url,
      branch: {
        campaign: `plan-${plan.id}-${language}`,
        channel: 'wayfinder-next',
        feature: 'reading-plans',
        tags: ['wayfinder-next', 'plan', slug, language, plan.id],
        data: {
          set_id: setId,
          slug,
          language,
          plan_id: plan.id,
          plan_title: plan.title ?? null,
        },
      },
      save: {
        source: 'plan' as const,
        title: plan.title || `Plan ${plan.id}`,
      },
      qrFilename: `qr-plan-${plan.id}-${language}.png`,
    }),
    [plan.url, plan.id, plan.title, language, slug, setId],
  );

  const t = useTranslations('plans');
  const resolveName = useLanguageName();
  const { state, qrContainerRef } = useDeeplinkModal(config, user.uid);

  const header = (
    <div className="flex-1 pe-2">
      <h2 id="modal-title" className="text-lg font-semibold tracking-[-0.03em] text-charcoal">
        {plan.title || t('planDetailsModal.untitledPlan')}
      </h2>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
        {publisher ? (
          <>
            <span>{publisher}</span>
            <span>&bull;</span>
          </>
        ) : loadingPublisher ? (
          <>
            <span className="italic">{t('planDetailsModal.loadingPublisher')}</span>
            <span>&bull;</span>
          </>
        ) : publisherFetchFailed ? (
          <>
            <span className="italic text-[--color-amber-30]">{t('planDetailsModal.publisherUnavailable')}</span>
            <span>&bull;</span>
          </>
        ) : null}
        <span>{resolveName(language)}</span>
      </div>
    </div>
  );

  const planInfoFooter = (
    <>
      <div className="flex items-center gap-3">
        <span className="rounded-full bg-[--color-amber-10] px-2.5 py-1 text-sm font-semibold text-[--color-amber-30]">
          ★ {plan.rating.toFixed(2)}
        </span>
        {plan.days && plan.days > 0 && (
          <span className="text-sm font-semibold text-muted">
            {t('planDetailsModal.daysSuffix', { days: plan.days })}
          </span>
        )}
      </div>

      {plan.description && (
        <div>
          <p className="text-sm text-muted">{plan.description}</p>
        </div>
      )}
    </>
  );

  return (
    <DeeplinkModal
      primaryUrl={plan.url}
      urlLabel={t('planDetailsModal.urlLabel')}
      header={header}
      state={state}
      qrContainerRef={qrContainerRef}
      onClose={onClose}
      footer={planInfoFooter}
    />
  );
}
