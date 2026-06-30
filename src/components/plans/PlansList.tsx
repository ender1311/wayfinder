'use client';

import dynamic from 'next/dynamic';
import { useState, useMemo, useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import type { AuthUser } from '@/lib/auth-user';
import { formatLanguageDisplay, type LanguageDisplayMode } from '@/lib/data/language-names';
import { useLanguageName } from '@/hooks/use-language-name';
import PlanSortControls, { type SortField, type SortDirection } from './PlanSortControls';
import type { Plan } from './PlanDetailsModal';

const PlanDetailsModal = dynamic(() => import('./PlanDetailsModal'), {
  ssr: false,
});

interface PlansListProps {
  plansByLanguage: Record<string, Plan[]>;
  selectedLanguages: string[];
  displayMode?: LanguageDisplayMode;
  user: AuthUser;
  slug: string;
  setId: number;
}

type PlanWithLanguage = Plan & { language: string };

export default function PlansList({
  plansByLanguage,
  selectedLanguages,
  displayMode = 'language_locale',
  user,
  slug,
  setId,
}: PlansListProps) {
  const t = useTranslations('plans');
  const resolveName = useLanguageName();
  // Sorting state
  const [sortField, setSortField] = useState<SortField>('rating');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  // Pagination state
  const [plansPerPage, setPlansPerPage] = useState(() => {
    if (typeof window === 'undefined') return 25;
    const stored = localStorage.getItem('plansPerPage');
    const value = Number(stored);
    return [10, 25, 50, 100].includes(value) ? value : 25;
  });
  const [pagesByKey, setPagesByKey] = useState<Record<string, number>>({});

  // Single-language focus for the jump bar
  const [focusedLanguage, setFocusedLanguage] = useState<string | null>(null);

  // Modal state
  const [selectedPlan, setSelectedPlan] = useState<{ plan: Plan; language: string } | null>(null);

  // Copy state
  const [copiedPlanId, setCopiedPlanId] = useState<string | null>(null);
  const copyResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyResetTimerRef.current) clearTimeout(copyResetTimerRef.current);
    };
  }, []);

  // Save to localStorage when plansPerPage changes
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('plansPerPage', String(plansPerPage));
    }
  }, [plansPerPage]);

  // Filter to show only selected languages
  const filteredPlans = useMemo(
    () => Object.entries(plansByLanguage).filter(([lang]) => selectedLanguages.includes(lang)),
    [plansByLanguage, selectedLanguages]
  );

  // Effective language: focusedLanguage if still valid, otherwise first available
  const activeLang = useMemo(() => {
    const langs = filteredPlans.map(([lang]) => lang);
    if (focusedLanguage && langs.includes(focusedLanguage)) return focusedLanguage;
    return langs[0] ?? null;
  }, [focusedLanguage, filteredPlans]);

  const pageKey = useMemo(
    () => `${sortField}:${sortDirection}:${selectedLanguages.join(',')}:${activeLang ?? ''}`,
    [sortDirection, sortField, selectedLanguages, activeLang]
  );

  // Sort plans within each language
  const sortedPlans = useMemo(() => {
    return filteredPlans.map(([lang, planList]) => {
      const sorted = [...planList].sort((a, b) => {
        let comparison = 0;

        if (sortField === 'rating') {
          comparison = a.rating - b.rating;
        } else if (sortField === 'days') {
          const aDays = a.days ?? 0;
          const bDays = b.days ?? 0;
          comparison = aDays - bDays;
        } else if (sortField === 'title') {
          const aTitle = a.title?.toLowerCase() ?? '';
          const bTitle = b.title?.toLowerCase() ?? '';
          comparison = aTitle.localeCompare(bTitle);
        }

        return sortDirection === 'asc' ? comparison : -comparison;
      });

      return [lang, sorted] as [string, Plan[]];
    });
  }, [filteredPlans, sortField, sortDirection]);

  // Only the active language's plans feed into pagination
  const activeLangPlans = useMemo(
    () => (activeLang ? sortedPlans.filter(([lang]) => lang === activeLang) : sortedPlans),
    [sortedPlans, activeLang]
  );

  const totalPlansCount = useMemo(
    () => activeLangPlans.reduce((acc, [, plans]) => acc + plans.length, 0),
    [activeLangPlans]
  );

  // Flatten active language's plans for pagination
  const flattenedPlans = useMemo(
    () =>
      activeLangPlans.flatMap(([lang, plans]) =>
        plans.map((plan) => ({ ...plan, language: lang } as PlanWithLanguage))
      ),
    [activeLangPlans]
  );

  // Calculate pagination
  const totalPages = Math.ceil(flattenedPlans.length / plansPerPage);
  const currentPage = pagesByKey[pageKey] ?? 1;
  const effectiveCurrentPage = totalPages > 0 ? Math.min(currentPage, totalPages) : 1;
  const startIndex = (effectiveCurrentPage - 1) * plansPerPage;
  const endIndex = startIndex + plansPerPage;
  const paginatedPlans = flattenedPlans.slice(startIndex, endIndex);

  // Group paginated plans back by language for display
  const paginatedByLanguage = useMemo(
    () =>
      paginatedPlans.reduce((acc, plan) => {
        const { language, ...planWithoutLanguage } = plan;
        if (!acc[language]) acc[language] = [];
        acc[language].push(planWithoutLanguage);
        return acc;
      }, {} as Record<string, Plan[]>),
    [paginatedPlans]
  );

  function goToPage(page: number) {
    if (page >= 1 && page <= totalPages) {
      setPagesByKey((prev) => ({ ...prev, [pageKey]: page }));
    }
  }

  function previousPage() {
    if (effectiveCurrentPage > 1) {
      goToPage(effectiveCurrentPage - 1);
    }
  }

  function nextPage() {
    if (effectiveCurrentPage < totalPages) {
      goToPage(effectiveCurrentPage + 1);
    }
  }

  function handleSortFieldChange(field: SortField) {
    setSortField(field);
  }

  function handleSortDirectionChange(direction: SortDirection) {
    setSortDirection(direction);
  }

  // Calculate visible page numbers
  const visiblePages = useMemo(() => {
    const maxVisible = 5;
    let startPage = Math.max(1, effectiveCurrentPage - Math.floor(maxVisible / 2));
    const endPage = Math.min(totalPages, startPage + maxVisible - 1);
    if (endPage - startPage < maxVisible - 1) {
      startPage = Math.max(1, endPage - maxVisible + 1);
    }
    return Array.from({ length: endPage - startPage + 1 }, (_, i) => startPage + i);
  }, [effectiveCurrentPage, totalPages]);

  function openModal(plan: Plan, language: string) {
    setSelectedPlan({ plan, language });
  }

  function closeModal() {
    setSelectedPlan(null);
  }

  async function quickCopy(plan: Plan, event: React.MouseEvent) {
    event.stopPropagation();
    try {
      await navigator.clipboard.writeText(plan.url);
      setCopiedPlanId(plan.id);
      if (copyResetTimerRef.current) clearTimeout(copyResetTimerRef.current);
      copyResetTimerRef.current = setTimeout(() => {
        setCopiedPlanId((prev) => (prev === plan.id ? null : prev));
      }, 1500);
    } catch {
      // No-op for clipboard failures
    }
  }

  if (Object.keys(plansByLanguage).length === 0) {
    return (
      <div className="rounded-[var(--yv-radius-card)] border border-border bg-cream p-8 text-center">
        <p className="text-muted">{t('noPlansFound')}</p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold tracking-[-0.03em] text-charcoal">
              {t('plansHeading')}
            </h2>
            <p className="text-sm text-muted">
              {t('plansShowing', { from: startIndex + 1, to: Math.min(endIndex, totalPlansCount), total: totalPlansCount })}
              {filteredPlans.length > 1 && (
                <span className="text-muted"> &middot; {t('plansLanguagesTotal', { count: filteredPlans.length })}</span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Per-page selector */}
            <div className="flex items-center gap-2">
              <label htmlFor="per-page-select" className="text-xs font-medium text-muted">
                {t('perPageLabel')}
              </label>
              <select
                id="per-page-select"
                className="yv-select min-w-[4rem] !min-h-0 !rounded-full !px-3 !py-2 text-xs"
                value={plansPerPage}
                onChange={(e) => {
                  setPlansPerPage(Number(e.target.value));
                }}
              >
                <option value="10">10</option>
                <option value="25">25</option>
                <option value="50">50</option>
                <option value="100">100</option>
              </select>
            </div>

            <PlanSortControls
              sortField={sortField}
              sortDirection={sortDirection}
              onSortFieldChange={handleSortFieldChange}
              onSortDirectionChange={handleSortDirectionChange}
            />
          </div>
        </div>

        {/* Language switcher — single-select, only shown when 2+ languages are selected */}
        {sortedPlans.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {sortedPlans.map(([lang, plans]) => (
              <button
                key={lang}
                type="button"
                onClick={() => setFocusedLanguage(lang)}
                title={formatLanguageDisplay(lang, 'language_locale', resolveName)}
                className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  activeLang === lang
                    ? 'bg-ink text-on-ink'
                    : 'border border-border bg-cream text-muted hover:border-[var(--yv-border-interactive)] hover:bg-[rgba(18,18,18,0.04)]'
                }`}
              >
                {formatLanguageDisplay(lang, displayMode, resolveName)}
                <span className={`ms-1.5 ${activeLang === lang ? 'text-off-white/70' : 'text-muted'}`}>
                  {plans.length}
                </span>
              </button>
            ))}
          </div>
        )}

        {Object.entries(paginatedByLanguage).map(([language, plans]) => (
          <div key={language} id={`lang-section-${language}`} className="scroll-mt-6 space-y-3">
            <h3
              className="text-base font-semibold text-charcoal"
              title={formatLanguageDisplay(language, 'language_locale', resolveName)}
            >
              {formatLanguageDisplay(language, displayMode, resolveName)}
              <span className="ms-2 text-sm font-normal text-muted">
                {t('planCountBadge', { count: plans.length })}
              </span>
            </h3>

            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {plans.map((plan, index) => {
                const hasDays = plan.days && plan.days > 0;
                return (
                  <div
                    key={plan.id}
                    className="group yv-rise-in relative"
                    style={{ animationDelay: `${Math.min(index, 12) * 40}ms` }}
                  >
                    {/* Quick Copy Button — sibling of card body, NOT nested inside it */}
                    <button
                      type="button"
                      className="absolute end-2 top-2 z-10 rounded-full border border-border bg-cream p-2 text-muted opacity-0 transition hover:bg-[rgba(18,18,18,0.06)] hover:text-charcoal group-hover:opacity-100"
                      onClick={(e) => quickCopy(plan, e)}
                      aria-label={t('copyPlanUrlAriaLabel')}
                      title={t('copyUrlTitle')}
                    >
                      {copiedPlanId === plan.id ? (
                        <svg className="yv-pop h-4 w-4 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      ) : (
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                        </svg>
                      )}
                    </button>

                    {/* Card body — sole interactive region */}
                    <button
                      type="button"
                      className="yv-card-lift flex w-full cursor-pointer flex-col rounded-[var(--yv-radius-card)] border border-border bg-cream p-4 text-start transition hover:border-[var(--yv-border-interactive)] hover:bg-[rgba(18,18,18,0.04)]"
                      onClick={() => openModal(plan, language)}
                    >
                      <div className="mb-2 flex items-center gap-2 pe-8">
                        <span className="rounded-full bg-[--color-amber-10] px-2.5 py-1 text-xs font-semibold text-[--color-amber-30]">
                          ★ {plan.rating.toFixed(2)}
                        </span>
                        <span className="rounded-full bg-[--color-blue-10] px-2.5 py-1 text-xs font-semibold text-[--color-blue-30]">
                          {hasDays ? t('planDays', { days: plan.days! }) : t('planDaysUnknown')}
                        </span>
                      </div>

                      {plan.title && (
                        <h4 className="mb-1 line-clamp-2 text-sm font-semibold text-charcoal">
                          {plan.title}
                        </h4>
                      )}

                      {plan.description && (
                        <p className="mb-3 line-clamp-2 flex-1 text-xs text-muted">
                          {plan.description}
                        </p>
                      )}

                      <div className="mt-auto text-xs font-semibold text-charcoal">
                        {t('viewDetails')} &rarr;
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
            <div className="text-sm text-muted">
              {t('paginationPage', { current: effectiveCurrentPage, total: totalPages })}
            </div>

            <div className="flex items-center gap-2">
              {/* Previous Button */}
              <button
                type="button"
                className="yv-button-ghost !px-3 !py-2 text-sm"
                onClick={previousPage}
                disabled={effectiveCurrentPage === 1}
              >
                {t('paginationPrevious')}
              </button>

              {/* Page Numbers */}
              <div className="flex items-center gap-1">
                {visiblePages.map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    className={`rounded-full px-3 py-2 text-sm font-semibold transition ${
                      effectiveCurrentPage === pageNum
                        ? 'bg-ink text-on-ink'
                        : 'border border-border bg-cream text-muted hover:bg-[rgba(18,18,18,0.04)]'
                    }`}
                    onClick={() => goToPage(pageNum)}
                  >
                    {pageNum}
                  </button>
                ))}
              </div>

              {/* Next Button */}
              <button
                type="button"
                className="yv-button-ghost !px-3 !py-2 text-sm"
                onClick={nextPage}
                disabled={effectiveCurrentPage === totalPages}
              >
                {t('paginationNext')}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Plan Details Modal */}
      {selectedPlan && (
        <PlanDetailsModal
          plan={selectedPlan.plan}
          language={selectedPlan.language}
          slug={slug}
          setId={setId}
          user={user}
          onClose={closeModal}
        />
      )}
    </>
  );
}
