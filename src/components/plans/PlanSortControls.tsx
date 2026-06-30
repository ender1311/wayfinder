'use client';

import { useTranslations } from 'next-intl';

export type SortField = 'rating' | 'days' | 'title';
export type SortDirection = 'asc' | 'desc';

interface PlanSortControlsProps {
  sortField: SortField;
  sortDirection: SortDirection;
  onSortFieldChange: (field: SortField) => void;
  onSortDirectionChange: (direction: SortDirection) => void;
}

const buttonBaseClass =
  'yv-toolbar-button';
const activeButtonClass =
  'yv-toolbar-button-active';
const inactiveButtonClass =
  '';

export default function PlanSortControls({
  sortField,
  sortDirection,
  onSortFieldChange,
  onSortDirectionChange,
}: PlanSortControlsProps) {
  const t = useTranslations('plans');

  function toggleDirection() {
    onSortDirectionChange(sortDirection === 'asc' ? 'desc' : 'asc');
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold text-muted">{t('sort.label')}</span>

      <div role="group" aria-label={t('sort.groupAriaLabel')} className="flex gap-1">
        <button
          type="button"
          className={`${buttonBaseClass} ${sortField === 'rating' ? activeButtonClass : inactiveButtonClass}`}
          onClick={() => onSortFieldChange('rating')}
          aria-pressed={sortField === 'rating'}
        >
          {t('sort.rating')}
        </button>
        <button
          type="button"
          className={`${buttonBaseClass} ${sortField === 'days' ? activeButtonClass : inactiveButtonClass}`}
          onClick={() => onSortFieldChange('days')}
          aria-pressed={sortField === 'days'}
        >
          {t('sort.planLength')}
        </button>
        <button
          type="button"
          className={`${buttonBaseClass} ${sortField === 'title' ? activeButtonClass : inactiveButtonClass}`}
          onClick={() => onSortFieldChange('title')}
          aria-pressed={sortField === 'title'}
        >
          {t('sort.titleAz')}
        </button>
      </div>

      <button
        type="button"
        className={`${buttonBaseClass} ${activeButtonClass} flex items-center gap-1`}
        onClick={toggleDirection}
        aria-label={t('sort.toggleAriaLabel')}
      >
        {sortDirection === 'asc' ? (
          <>
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 15l7-7 7 7" />
            </svg>
            <span>{t('sort.ascending')}</span>
          </>
        ) : (
          <>
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
            </svg>
            <span>{t('sort.descending')}</span>
          </>
        )}
      </button>
    </div>
  );
}
