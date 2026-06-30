'use client';

import { useState, useMemo, useRef, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { collectionDisplayTitle, type CollectionCategory, type CollectionPreset } from '@/lib/data/collections';

interface RecentCollection {
  id: number;
  title: string;
  slug: string;
  timestamp: number;
}

interface CollectionPickerProps {
  collections: CollectionPreset[];
  recentCollections?: RecentCollection[];
  onSelect: (id: number) => void;
  onManualEntry?: () => void;
  loading?: boolean;
}

type FlatItem = {
  type: 'recent' | 'category' | 'collection' | 'manual';
  id?: number;
  category?: CollectionCategory;
};

const formControlClass = 'yv-input';

const categoryOrder: CollectionCategory[] = ['topics', 'seasons', 'bible', 'reading', 'featured', 'demographics', 'other'];

export default function CollectionPicker({
  collections = [],
  recentCollections = [],
  onSelect,
  onManualEntry,
  loading = false,
}: CollectionPickerProps) {
  const t = useTranslations('plans');
  const [searchQuery, setSearchQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [collapsedCategories, setCollapsedCategories] = useState<Set<CollectionCategory>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Resolve a collection's display title from the i18n catalog when available,
  // falling back to the API-provided title (or "Set <id>" for unnamed sets).
  function localizedCollectionTitle(slug: string, title: string, id: number): string {
    const key = `collections.${slug}.title`;
    return t.has(key) ? t(key) : collectionDisplayTitle(title, id);
  }

  // Filter by search
  const filtered = useMemo(
    () =>
      collections.filter(
        (c) =>
          c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          String(c.id).includes(searchQuery)
      ),
    [collections, searchQuery]
  );

  // Group by category
  const grouped = useMemo(() => {
    const groups = new Map<CollectionCategory, CollectionPreset[]>();

    for (const collection of filtered) {
      const category = collection.category;
      if (!groups.has(category)) {
        groups.set(category, []);
      }
      groups.get(category)!.push(collection);
    }

    // Sort collections within each category by title
    for (const [, items] of groups) {
      items.sort((a, b) => a.title.localeCompare(b.title));
    }

    return groups;
  }, [filtered]);

  // Create flat list for keyboard navigation
  const flatItems = useMemo(() => {
    const items: FlatItem[] = [];

    // Add recent collections
    if (recentCollections.length > 0) {
      for (const recent of recentCollections.slice(0, 5)) {
        items.push({ type: 'recent', id: recent.id });
      }
    }

    // Add grouped collections
    for (const category of categoryOrder) {
      const itemsInCategory = grouped.get(category);
      if (itemsInCategory && itemsInCategory.length > 0) {
        items.push({ type: 'category', category });
        if (!collapsedCategories.has(category)) {
          for (const collection of itemsInCategory) {
            items.push({ type: 'collection', id: collection.id });
          }
        }
      }
    }

    // Add manual entry option
    items.push({ type: 'manual' });

    return items;
  }, [recentCollections, grouped, collapsedCategories]);

  const toggleCategory = useCallback((category: CollectionCategory) => {
    setCollapsedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(category)) {
        next.delete(category);
      } else {
        next.add(category);
      }
      return next;
    });
  }, []);

  function handleCollectionClick(id: number) {
    onSelect(id);
    setIsOpen(false);
    setSearchQuery('');
  }

  function handleManualClick() {
    onManualEntry?.();
    setIsOpen(false);
    setSearchQuery('');
  }

  function scrollToHighlighted() {
    const element = dropdownRef.current?.querySelector(`[data-index="${highlightedIndex}"]`);
    if (element) {
      element.scrollIntoView({ block: 'nearest' });
    }
  }

  function selectHighlighted() {
    const item = flatItems[highlightedIndex];
    if (!item) return;

    if (item.type === 'collection' || item.type === 'recent') {
      if (item.id) {
        onSelect(item.id);
        setIsOpen(false);
        setSearchQuery('');
      }
    } else if (item.type === 'manual') {
      onManualEntry?.();
      setIsOpen(false);
      setSearchQuery('');
    } else if (item.type === 'category') {
      toggleCategory(item.category!);
    }
  }

  function handleInputFocus() {
    setIsOpen(true);
  }

  function handleInputBlur(e: React.FocusEvent) {
    const relatedTarget = e.relatedTarget as HTMLElement;
    if (relatedTarget && dropdownRef.current?.contains(relatedTarget)) {
      return;
    }
    setTimeout(() => {
      setIsOpen(false);
    }, 200);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter') {
        setIsOpen(true);
        e.preventDefault();
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex((prev) => {
          const next = Math.min(prev + 1, flatItems.length - 1);
          setTimeout(scrollToHighlighted, 0);
          return next;
        });
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex((prev) => {
          const next = Math.max(prev - 1, 0);
          setTimeout(scrollToHighlighted, 0);
          return next;
        });
        break;
      case 'Enter':
        e.preventDefault();
        selectHighlighted();
        break;
      case 'Escape':
        e.preventDefault();
        setIsOpen(false);
        setSearchQuery('');
        inputRef.current?.blur();
        break;
      case 'Tab':
        setIsOpen(false);
        break;
    }
  }

  return (
    <div className="relative">
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setHighlightedIndex(0);
          }}
          className={`${formControlClass} pe-10`}
          role="combobox"
          aria-expanded={isOpen}
          aria-controls="collection-listbox"
          aria-activedescendant={isOpen ? `option-${highlightedIndex}` : undefined}
          aria-autocomplete="list"
          placeholder={t('collectionPicker.searchPlaceholder')}
          disabled={loading}
          onFocus={handleInputFocus}
          onBlur={handleInputBlur}
          onKeyDown={handleKeyDown}
        />
        <div className="pointer-events-none absolute inset-y-0 end-0 flex items-center pe-3">
          {loading ? (
            <span
              className="h-4 w-4 animate-spin rounded-full border-2 border-[rgba(18,18,18,0.15)] border-t-charcoal"
              aria-hidden="true"
            />
          ) : (
            <svg
              className="h-4 w-4 text-muted"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
            </svg>
          )}
        </div>
      </div>

      {isOpen && (
        <div
          ref={dropdownRef}
          id="collection-listbox"
          role="listbox"
          aria-label={t('collectionPicker.listboxAriaLabel')}
          className="yv-scale-in absolute z-50 mt-2 max-h-[450px] w-full origin-top overflow-auto rounded-[var(--yv-radius-card)] border border-border bg-cream shadow-[var(--yv-focus-shadow)]"
          tabIndex={-1}
        >
          {recentCollections.length > 0 && !searchQuery && (
            <>
              <div className="border-b border-border px-3 py-2">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{t('collectionPicker.recentHeading')}</p>
              </div>
              <div className="flex flex-wrap gap-2 p-3">
                {recentCollections.slice(0, 5).map((recent) => {
                  const flatIndex = flatItems.findIndex((item) => item.type === 'recent' && item.id === recent.id);
                  return (
                    <button
                      key={recent.id}
                      type="button"
                      id={`option-${flatIndex}`}
                      className={`rounded-full px-3 py-2 text-xs font-semibold transition ${
                        flatIndex === highlightedIndex
                          ? 'bg-ink text-on-ink'
                          : 'bg-[rgba(18,18,18,0.06)] text-muted hover:bg-[rgba(18,18,18,0.1)]'
                      }`}
                      data-index={flatIndex}
                      onClick={() => handleCollectionClick(recent.id)}
                    >
                      {localizedCollectionTitle(recent.slug, recent.title, recent.id)}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {Array.from(grouped.entries()).map(([category, items]) => {
            const categoryFlatIndex = flatItems.findIndex((item) => item.type === 'category' && item.category === category);
            const isCategoryCollapsed = collapsedCategories.has(category);
            return (
              <div key={category} className="border-t border-border">
                <button
                  type="button"
                  id={`option-${categoryFlatIndex}`}
                  className="flex w-full items-center justify-between px-3 py-2 text-start text-xs font-semibold uppercase tracking-[0.14em] text-muted transition hover:bg-[rgba(18,18,18,0.05)]"
                  data-index={categoryFlatIndex}
                  onClick={() => toggleCategory(category)}
                >
                  <span>{t(`collectionCategories.${category}`)}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-muted">{items.length}</span>
                    <svg
                      className={`h-3 w-3 transition-transform ${isCategoryCollapsed ? '-rotate-90' : ''}`}
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
                    </svg>
                  </div>
                </button>
                {!isCategoryCollapsed && (
                  <ul>
                    {items.map((collection) => {
                      const flatIndex = flatItems.findIndex((item) => item.type === 'collection' && item.id === collection.id);
                      return (
                        <li
                          key={collection.id}
                          role="option"
                          id={`option-${flatIndex}`}
                          aria-selected={flatIndex === highlightedIndex}
                          data-index={flatIndex}
                          className={`cursor-pointer px-3 py-2 text-sm transition ${
                            flatIndex === highlightedIndex
                              ? 'bg-ink text-on-ink'
                              : 'text-charcoal hover:bg-[rgba(18,18,18,0.06)]'
                          }`}
                          onClick={() => handleCollectionClick(collection.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleCollectionClick(collection.id);
                            }
                          }}
                          tabIndex={-1}
                        >
                          <div className="flex items-center justify-between">
                            <span>{localizedCollectionTitle(collection.slug, collection.title, collection.id)}</span>
                            <span className={`${flatIndex === highlightedIndex ? 'text-on-ink/70' : 'text-muted'} text-xs`}>
                              {collection.id}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}

          {(() => {
            const manualFlatIndex = flatItems.findIndex((item) => item.type === 'manual');
            return (
              <div className="border-t border-border">
                <button
                  type="button"
                  id={`option-${manualFlatIndex}`}
                  className={`flex w-full items-center gap-2 px-3 py-2 text-start text-sm font-medium transition ${
                    manualFlatIndex === highlightedIndex
                      ? 'bg-ink text-on-ink'
                      : 'text-muted hover:bg-[rgba(18,18,18,0.06)]'
                  }`}
                  data-index={manualFlatIndex}
                  onClick={handleManualClick}
                >
                  <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
                  </svg>
                  {t('collectionPicker.enterCustomSetId')}
                </button>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
