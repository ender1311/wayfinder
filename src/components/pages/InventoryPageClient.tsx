'use client';

import { useState, useMemo, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import {
  CATEGORY_SLUG,
  DEEPLINK_CATEGORIES,
  DEEPLINK_INVENTORY,
  type DeeplinkEntry,
} from '@/lib/data/deeplink-inventory-data';
import { filterDeeplinks } from '@/lib/utils/inventory';
import { useUserVersions } from '@/hooks/use-user-versions';
import DeeplinkEntryRow from '@/components/inventory/DeeplinkEntryRow';
import DeeplinkBuilderPanel from '@/components/inventory/DeeplinkBuilderPanel';
import { InfoTooltip } from '@/components/InfoTooltip';
import { PageHero } from '@/components/PageHero';

export default function InventoryPageClient() {
  const t = useTranslations('inventory');
  const { versions, addVersion, updateVersion, deleteVersion, fetchVersionInfo } =
    useUserVersions([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [selectedEntry, setSelectedEntry] = useState<DeeplinkEntry | null>(null);

  const filteredEntries = useMemo(
    () => filterDeeplinks(DEEPLINK_INVENTORY, searchQuery),
    [searchQuery],
  );

  // When searching, auto-expand all categories that have matches
  const visibleExpanded = useMemo(() => {
    if (!searchQuery.trim()) return expandedCategories;
    return new Set(filteredEntries.map((e) => e.category));
  }, [searchQuery, filteredEntries, expandedCategories]);

  const toggleCategory = useCallback((category: string) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  }, []);

  const handleSelectEntry = useCallback((entry: DeeplinkEntry) => {
    setSelectedEntry(entry);
  }, []);

  const entriesByCategory = useMemo(() => {
    const map = new Map<string, DeeplinkEntry[]>();
    for (const cat of DEEPLINK_CATEGORIES) {
      const entries = filteredEntries.filter((e) => e.category === cat);
      if (entries.length > 0) map.set(cat, entries);
    }
    return map;
  }, [filteredEntries]);

  return (
    <div className="flex flex-col gap-6">
      <PageHero
        eyebrow={t('eyebrow')}
        title={t('heading')}
        description={t('description', { count: DEEPLINK_INVENTORY.length })}
      />

      <div className="yv-field">
        <label className="inline-flex items-center gap-1.5 yv-label" htmlFor="deeplink-search">
          {t('searchLabel')} <InfoTooltip content={t('searchTooltip')} />
        </label>
        <input
          id="deeplink-search"
          type="search"
          className="yv-input"
          placeholder={t('searchPlaceholder')}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          aria-label={t('searchAriaLabel')}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
        {/* Left column: category accordions */}
        <div className="flex flex-col gap-2">
          {entriesByCategory.size === 0 && (
            <p className="py-8 text-center text-sm text-muted">
              {t('emptySearch')}
            </p>
          )}
          {DEEPLINK_CATEGORIES.map((category) => {
            const entries = entriesByCategory.get(category);
            if (!entries) return null;
            const isOpen = visibleExpanded.has(category);
            return (
              <div
                key={category}
                className="overflow-hidden rounded-2xl border border-border bg-cream"
              >
                <button
                  type="button"
                  className="flex w-full items-center justify-between px-4 py-3 text-start"
                  onClick={() => toggleCategory(category)}
                >
                  <span className="text-sm font-semibold text-charcoal">
                    {CATEGORY_SLUG[category]
                      ? t(`categories.${CATEGORY_SLUG[category]}` as Parameters<typeof t>[0])
                      : category}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted">{entries.length}</span>
                    <svg
                      className={`h-4 w-4 text-muted transition-transform ${isOpen ? 'rotate-180' : ''}`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </button>
                {isOpen && (
                  <div className="flex flex-col border-t border-border py-1">
                    {entries.map((entry) => (
                      <DeeplinkEntryRow
                        key={entry.id}
                        entry={entry}
                        isSelected={selectedEntry?.id === entry.id}
                        onSelect={() => handleSelectEntry(entry)}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Right column: builder panel — sticky on desktop */}
        <div className="lg:sticky lg:top-24">
          {selectedEntry ? (
            <div className="rounded-2xl border border-border bg-cream p-5">
              {/* key resets all panel state when the entry changes */}
              <DeeplinkBuilderPanel
                key={selectedEntry.id}
                entry={selectedEntry}
                versions={versions}
                addVersion={addVersion}
                updateVersion={updateVersion}
                deleteVersion={deleteVersion}
                fetchVersionInfo={fetchVersionInfo}
              />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border p-12 text-center">
              <div className="flex flex-col items-center gap-2 text-sm text-muted">
                <p>{t('emptySelectionLine1')}</p>
                <p className="inline-flex items-center gap-1.5">
                  <InfoTooltip content={t('emptySelectionTooltip')} />
                  <span>{t('emptySelectionLine2')}</span>
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
