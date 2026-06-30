'use client';

import { useState, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { COLLECTION_PRESETS, collectionDisplayTitle, type CollectionPreset } from '@/lib/data/collections';
import CollectionPicker from './CollectionPicker';

export interface RecentCollection {
  id: number;
  title: string;
  slug: string;
  timestamp: number;
}

export interface Collection {
  id: number;
  title: string;
  slug: string;
  createdAt?: unknown;
}

interface SetIdInputProps {
  onSubmit: (setId: number) => void;
  loading?: boolean;
  recentCollections?: RecentCollection[];
  userCollections?: Collection[];
  masterCollections?: CollectionPreset[];
}

const formControlClass = 'yv-input';

const primaryButtonClass = 'yv-button-primary';

export default function SetIdInput({
  onSubmit,
  loading = false,
  recentCollections = [],
  userCollections = [],
  masterCollections = [],
}: SetIdInputProps) {
  const t = useTranslations('plans');
  const [setId, setSetId] = useState('');
  const [inputMode, setInputMode] = useState<'select' | 'manual'>('select');

  const effectiveMasterList = useMemo(
    () => (masterCollections.length > 0 ? masterCollections : COLLECTION_PRESETS),
    [masterCollections]
  );

  const masterIds = useMemo(() => new Set(effectiveMasterList.map((p) => p.id)), [effectiveMasterList]);

  const uniqueUserCollections = useMemo(
    () => userCollections.filter((coll) => !masterIds.has(coll.id)),
    [userCollections, masterIds]
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const id = parseInt(setId, 10);
    if (id && id > 0) {
      onSubmit(id);
    }
  }

  function handleQuickLoad(id: number) {
    setSetId(String(id));
    onSubmit(id);
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="yv-eyebrow">{t('setInput.eyebrow')}</p>
        <h3 className="mt-2 text-xl font-semibold tracking-[-0.03em] text-charcoal">
          {t('setInput.heading')}
        </h3>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          className={`yv-tab ${inputMode === 'select' ? 'yv-tab-active' : ''}`}
          onClick={() => setInputMode('select')}
          disabled={loading}
        >
          {t('setInput.tabChooseFromList')}
        </button>
        <button
          type="button"
          className={`yv-tab ${inputMode === 'manual' ? 'yv-tab-active' : ''}`}
          onClick={() => setInputMode('manual')}
          disabled={loading}
        >
          {t('setInput.tabEnterManually')}
        </button>
      </div>

      {inputMode === 'select' ? (
        <CollectionPicker
          collections={effectiveMasterList}
          recentCollections={recentCollections}
          loading={loading}
          onSelect={(id) => {
            setSetId(String(id));
            onSubmit(id);
          }}
          onManualEntry={() => {
            setInputMode('manual');
            setSetId('');
          }}
        />
      ) : (
        <form onSubmit={handleSubmit} className="flex gap-3">
          <input
            type="number"
            className={formControlClass}
            value={setId}
            onChange={(e) => setSetId(e.target.value)}
            placeholder={t('setInput.placeholder')}
            disabled={loading}
            min="1"
          />
          <button type="submit" className={`${primaryButtonClass} min-w-32`} disabled={loading || !setId}>
            {loading ? (
              <>
                <span
                  className="h-4 w-4 animate-spin rounded-full border-2 border-[rgba(252,250,250,0.3)] border-t-off-white"
                  aria-hidden="true"
                />
                {t('setInput.fetchingButton')}
              </>
            ) : (
              t('setInput.getCollectionsButton')
            )}
          </button>
        </form>
      )}

      {loading && (
        <p className="shimmer-text yv-dots mt-2 text-sm font-medium" role="status">
          {t('setInput.fetchingStatus')}
        </p>
      )}

      <p className="text-xs text-muted">
        {uniqueUserCollections.length > 0
          ? t('setInput.masterListCountWithSaved', { count: effectiveMasterList.length, saved: uniqueUserCollections.length })
          : t('setInput.masterListCount', { count: effectiveMasterList.length })}{' '}
        |{' '}
        <a
          href="https://cassi.thewardro.be/collections"
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-charcoal"
        >
          {t('setInput.browseAllCassi')}
        </a>
      </p>

      {recentCollections.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{t('setInput.recentlyViewed')}</p>
          <div className="flex flex-wrap gap-2">
            {recentCollections.slice(0, 5).map((collection, index) => (
              <button
                key={collection.id}
                type="button"
                className="yv-pill yv-card-lift yv-rise-in hover:border-[rgba(18,18,18,0.4)] hover:text-charcoal"
                style={{ animationDelay: `${index * 40}ms` }}
                onClick={() => handleQuickLoad(collection.id)}
                disabled={loading}
                aria-label={t('setInput.loadCollectionAriaLabel', { title: collectionDisplayTitle(collection.title, collection.id), id: collection.id })}
              >
                <svg className="h-3.5 w-3.5 opacity-60" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {collectionDisplayTitle(collection.title, collection.id)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
