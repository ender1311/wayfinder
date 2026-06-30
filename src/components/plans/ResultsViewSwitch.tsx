'use client';

import { useTranslations } from 'next-intl';

type ViewMode = 'collections' | 'plans';

interface ResultsViewSwitchProps {
  viewMode: ViewMode;
  onChange: (mode: ViewMode) => void;
  collectionsCount: number;
  plansCount: number;
  plansDisabled?: boolean;
  plansLoading?: boolean;
}

export default function ResultsViewSwitch({
  viewMode,
  onChange,
  collectionsCount,
  plansCount,
  plansDisabled = false,
  plansLoading = false,
}: ResultsViewSwitchProps) {
  const t = useTranslations('plans');

  return (
    <div className="yv-segmented" role="group" aria-label={t('resultsView.ariaLabel')}>
      <button
        type="button"
        aria-pressed={viewMode === 'collections'}
        className={`yv-segmented-option ${viewMode === 'collections' ? 'yv-segmented-active' : ''}`}
        onClick={() => onChange('collections')}
      >
        {t('resultsView.collections')}
        <span className="yv-segmented-count">{t('resultsView.languagesCount', { count: collectionsCount })}</span>
      </button>
      <button
        type="button"
        aria-pressed={viewMode === 'plans'}
        className={`yv-segmented-option ${viewMode === 'plans' ? 'yv-segmented-active' : ''}`}
        onClick={() => onChange('plans')}
        disabled={plansDisabled}
      >
        {t('resultsView.plans')}
        {plansLoading ? (
          <span className="yv-segmented-count yv-dots">{t('resultsView.loadingPlans')}</span>
        ) : (
          <span className="yv-segmented-count">{t('resultsView.plansCount', { count: plansCount })}</span>
        )}
      </button>
    </div>
  );
}
