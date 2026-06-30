'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { useTranslations } from 'next-intl';
import {
  formatLanguageDisplay,
  DISPLAY_MODE_LABELS,
  type LanguageDisplayMode,
} from '@/lib/data/language-names';
import { useLanguageName } from '@/hooks/use-language-name';

interface LanguageFilterProps {
  allLanguages: string[];
  selectedLanguages: string[];
  onFilterChange: (languages: string[]) => void;
  languageSets?: Record<string, string[]>;
  displayMode?: LanguageDisplayMode;
  onDisplayModeChange?: (mode: LanguageDisplayMode) => void;
}

const formControlClass = 'yv-input';

export default function LanguageFilter({
  allLanguages,
  selectedLanguages,
  onFilterChange,
  languageSets,
  displayMode: displayModeProp = 'language_locale',
  onDisplayModeChange,
}: LanguageFilterProps) {
  const t = useTranslations('plans');
  const tLang = useTranslations('languages');
  const resolveName = useLanguageName();
  const [searchTerm, setSearchTerm] = useState('');
  const [viewOptionsOpen, setViewOptionsOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(true);
  const displayMode = displayModeProp;
  const viewOptionsButtonRef = useRef<HTMLButtonElement>(null);

  function handleDisplayModeChange(mode: LanguageDisplayMode) {
    onDisplayModeChange?.(mode);
    setViewOptionsOpen(false);
  }

  // Click outside handler for view options popover
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (viewOptionsOpen && viewOptionsButtonRef.current && !viewOptionsButtonRef.current.contains(event.target as Node)) {
        const popover = document.getElementById('view-options-popover');
        if (popover && !popover.contains(event.target as Node)) {
          setViewOptionsOpen(false);
        }
      }
    }
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, [viewOptionsOpen]);

  const filteredLanguages = useMemo(
    () =>
      allLanguages
        .filter((lang) => {
          const searchLower = searchTerm.toLowerCase();
          const langName = resolveName(lang).toLowerCase();
          return lang.toLowerCase().includes(searchLower) || langName.includes(searchLower);
        })
        .sort((a, b) => resolveName(a).localeCompare(resolveName(b))),
    [allLanguages, searchTerm, resolveName]
  );

  const activeSet = useMemo(() => {
    if (!languageSets || selectedLanguages.length === 0) return 'custom';

    if (
      selectedLanguages.length === allLanguages.length &&
      selectedLanguages.every((lang) => allLanguages.includes(lang))
    ) {
      return 'all';
    }

    if (
      languageSets.en &&
      selectedLanguages.length === languageSets.en.length &&
      selectedLanguages.every((lang) => languageSets.en.includes(lang)) &&
      languageSets.en.every((lang) => selectedLanguages.includes(lang))
    ) {
      return 'en';
    }

    for (const [setKey, setLangs] of Object.entries(languageSets)) {
      if (
        setKey !== 'en' &&
        selectedLanguages.length === setLangs.length &&
        selectedLanguages.every((lang) => setLangs.includes(lang)) &&
        setLangs.every((lang) => selectedLanguages.includes(lang))
      ) {
        return setKey;
      }
    }

    return 'custom';
  }, [allLanguages, languageSets, selectedLanguages]);

  // Summary built imperatively; ICU key handles plural but we compose extra detail here.
  const summaryBase = useMemo(
    () => ({ selected: selectedLanguages.length, total: allLanguages.length }),
    [selectedLanguages.length, allLanguages.length]
  );
  const summaryDetail = useMemo(() => {
    if (selectedLanguages.length === 0) return '';
    const names = selectedLanguages.slice(0, 3).map(resolveName);
    const suffix = selectedLanguages.length > 3 ? '…' : '';
    return ` — ${names.join(', ')}${suffix}`;
  }, [selectedLanguages, resolveName]);

  function handleSetChange(setKey: string) {
    if (setKey === 'all') {
      onFilterChange(allLanguages);
    } else if (languageSets && languageSets[setKey]) {
      const filtered = allLanguages.filter((lang) => languageSets[setKey].includes(lang));
      onFilterChange(filtered);
    }
  }

  function handleLanguageToggle(lang: string) {
    const newSelection = selectedLanguages.includes(lang)
      ? selectedLanguages.filter((l) => l !== lang)
      : [...selectedLanguages, lang];
    onFilterChange(newSelection);
  }

  function selectAll() {
    onFilterChange(allLanguages);
  }

  function selectNone() {
    onFilterChange([]);
  }

  return (
    <div className="space-y-4">
      {/* Collapsible Header */}
      <button
        type="button"
        className="flex flex-wrap items-baseline gap-2 text-sm font-semibold text-muted hover:text-charcoal"
        aria-expanded={!isCollapsed}
        onClick={() => setIsCollapsed(!isCollapsed)}
      >
        <span className={`inline-block w-4 text-center transition-transform ${!isCollapsed ? 'rotate-90' : ''}`}>
          &#9656;
        </span>
        {t('filter.toggleLabel')}
        {isCollapsed && (
          <span className="text-xs font-medium normal-case text-muted">
            {t('filter.selectedSummary', summaryBase)}{summaryDetail}
          </span>
        )}
      </button>

      {/* Collapsible Content */}
      <div className={`yv-collapse ${!isCollapsed ? 'yv-collapse-open' : ''}`}>
        <div className="min-h-0 space-y-4 overflow-hidden pt-2">
          {/* Predefined sets */}
          {languageSets && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={`yv-pill ${activeSet === 'all' ? '!bg-ink !text-off-white' : ''}`}
                onClick={() => handleSetChange('all')}
              >
                {t('filter.allPreset', { count: allLanguages.length })}
              </button>
              {Object.keys(languageSets).map((setKey) => (
                <button
                  key={setKey}
                  type="button"
                  className={`yv-pill ${activeSet === setKey ? '!bg-ink !text-off-white' : ''}`}
                  onClick={() => handleSetChange(setKey)}
                >
                  {setKey} ({languageSets[setKey].length})
                </button>
              ))}
            </div>
          )}

          {/* Search, display mode, and bulk actions */}
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              className={`${formControlClass} flex-1 min-w-48`}
              placeholder={t('filter.searchPlaceholder')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {/* View options icon button with popover */}
            <div className="relative">
              <button
                ref={viewOptionsButtonRef}
                type="button"
                className={`flex size-11 items-center justify-center rounded-full border border-border bg-cream text-muted transition hover:bg-[rgba(18,18,18,0.04)] hover:text-charcoal ${
                  viewOptionsOpen ? 'border-charcoal ring-4 ring-[rgba(18,18,18,0.12)]' : ''
                }`}
                aria-label={t('filter.changeViewTitle', { mode: tLang(`displayModes.${displayMode}` as Parameters<typeof tLang>[0]) })}
                aria-haspopup="menu"
                aria-expanded={viewOptionsOpen}
                aria-controls="view-options-popover"
                title={t('filter.changeViewTitle', { mode: tLang(`displayModes.${displayMode}` as Parameters<typeof tLang>[0]) })}
                onClick={() => setViewOptionsOpen(!viewOptionsOpen)}
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="size-4" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                  <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                </svg>
              </button>
              {viewOptionsOpen && (
                <div
                  id="view-options-popover"
                  className="yv-scale-in absolute end-0 top-full z-50 mt-2 min-w-44 origin-top-right rounded-[var(--yv-radius-card)] border border-border bg-cream py-2 shadow-[var(--yv-focus-shadow)]"
                >
                  <div className="px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-muted">
                    {t('filter.changeViewHeading')}
                  </div>
                  {(Object.keys(DISPLAY_MODE_LABELS) as LanguageDisplayMode[]).map((value) => (
                    <button
                      key={value}
                      type="button"
                      className={`flex w-full items-center gap-2 px-3 py-2 text-sm text-start hover:bg-[rgba(18,18,18,0.06)] ${
                        displayMode === value ? 'text-charcoal' : 'text-muted'
                      }`}
                      onClick={() => handleDisplayModeChange(value)}
                    >
                      {displayMode === value ? (
                        <svg xmlns="http://www.w3.org/2000/svg" className="size-4" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      ) : (
                        <span className="size-4"></span>
                      )}
                      {tLang(`displayModes.${value}` as Parameters<typeof tLang>[0])}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              type="button"
              className="whitespace-nowrap text-xs font-semibold text-charcoal"
              onClick={selectAll}
            >
              {t('filter.selectAll')}
            </button>
            <button
              type="button"
              className="whitespace-nowrap text-xs font-semibold text-muted hover:text-charcoal"
              onClick={selectNone}
            >
              {t('filter.clear')}
            </button>
          </div>

          {/* Language checkboxes */}
          <div className="grid max-h-48 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {filteredLanguages.map((lang) => (
              <label
                key={lang}
                className={`flex cursor-pointer items-center gap-2 rounded-[var(--yv-radius-pill)] border border-border px-3 py-2 text-xs transition hover:bg-[rgba(18,18,18,0.04)] ${
                  selectedLanguages.includes(lang) ? 'bg-[rgba(18,18,18,0.06)]' : 'bg-cream'
                }`}
                title={formatLanguageDisplay(lang, 'language_locale', resolveName)}
              >
                <input
                  type="checkbox"
                  className="size-3.5 shrink-0 accent-charcoal"
                  checked={selectedLanguages.includes(lang)}
                  onChange={() => handleLanguageToggle(lang)}
                />
                <span className="truncate text-muted">
                  {formatLanguageDisplay(lang, displayMode, resolveName)}
                </span>
              </label>
            ))}
          </div>

          <div className="text-xs font-medium text-muted">
            {t('filter.selectedSummary', { selected: selectedLanguages.length, total: allLanguages.length })}
          </div>
        </div>
      </div>
    </div>
  );
}
