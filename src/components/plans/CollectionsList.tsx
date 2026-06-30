'use client';

import dynamic from 'next/dynamic';
import { useState, useMemo, useRef, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import type { AuthUser } from '@/lib/auth-user';
import { formatLanguageDisplay, type LanguageDisplayMode } from '@/lib/data/language-names';
import { useLanguageName } from '@/hooks/use-language-name';

const CollectionDetailsModal = dynamic(() => import('./CollectionDetailsModal'), {
  ssr: false,
});

export interface CollectionInfo {
  language: string;
  collection_id: string;
  url: string;
}

interface CollectionsListProps {
  collections: CollectionInfo[];
  slug: string;
  cassiUrl: string;
  setId: number;
  user: AuthUser | null;
  displayMode?: LanguageDisplayMode;
}

export default function CollectionsList({
  collections,
  slug,
  cassiUrl,
  setId,
  user,
  displayMode = 'language_locale',
}: CollectionsListProps) {
  const t = useTranslations('plans');
  const resolveName = useLanguageName();
  const [selectedCollection, setSelectedCollection] = useState<CollectionInfo | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [copiedLanguage, setCopiedLanguage] = useState<string | null>(null);
  const copyResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyResetTimerRef.current) clearTimeout(copyResetTimerRef.current);
    };
  }, []);

  async function handleCopyUrl(event: React.MouseEvent, url: string, language: string) {
    event.stopPropagation();
    await navigator.clipboard.writeText(url);
    setCopiedLanguage(language);
    if (copyResetTimerRef.current) clearTimeout(copyResetTimerRef.current);
    copyResetTimerRef.current = setTimeout(() => setCopiedLanguage(null), 1500);
  }

  function handleCardClick(collection: CollectionInfo) {
    if (!user) return;
    setSelectedCollection(collection);
    setShowModal(true);
  }

  function handleCloseModal() {
    setShowModal(false);
    setSelectedCollection(null);
  }

  const groupedCollections = useMemo(
    () =>
      collections.reduce(
        (acc, coll) => {
          if (!acc[coll.language]) {
            acc[coll.language] = [];
          }
          acc[coll.language].push(coll);
          return acc;
        },
        {} as Record<string, CollectionInfo[]>
      ),
    [collections]
  );

  if (collections.length === 0) {
    return (
      <div className="rounded-[var(--yv-radius-card)] border border-border bg-cream p-8 text-center">
        <p className="text-muted">{t('noCollectionsFound')}</p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-[-0.03em] text-charcoal">
            {t('collectionsHeading', { slug })}
          </h2>
          <a
            href={cassiUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-semibold text-charcoal"
          >
            {t('viewInCassi')}
          </a>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {Object.entries(groupedCollections)
            .sort(([a], [b]) => resolveName(a).localeCompare(resolveName(b)))
            .map(([language, colls], index) => (
            <div
              key={language}
              className="group yv-card-lift yv-rise-in relative cursor-pointer rounded-[var(--yv-radius-card)] border border-border bg-cream p-4 text-start transition hover:border-[var(--yv-border-interactive)] hover:bg-[rgba(18,18,18,0.04)]"
              style={{ animationDelay: `${Math.min(index, 12) * 40}ms` }}
              onClick={() => handleCardClick(colls[0])}
              onKeyDown={(e) => e.key === 'Enter' && handleCardClick(colls[0])}
              role="button"
              tabIndex={0}
              title={formatLanguageDisplay(language, 'language_locale', resolveName)}
            >
              <button
                type="button"
                className="absolute end-2 top-2 rounded-full p-2 text-muted hover:bg-[rgba(18,18,18,0.06)] hover:text-charcoal"
                onClick={(e) => handleCopyUrl(e, colls[0].url, language)}
                title={t('copyUrlTitle')}
              >
                {copiedLanguage === language ? (
                  <svg className="yv-pop h-4 w-4 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                  </svg>
                ) : (
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                )}
              </button>
              <div className="mb-1 pe-6 text-sm font-semibold text-charcoal truncate">
                {formatLanguageDisplay(language, displayMode, resolveName)}
              </div>
              <div className="mb-2 text-xs text-muted">
                {t('collectionIdLabel', { id: colls[0].collection_id })}
              </div>
              <span className="text-xs font-semibold text-charcoal">
                {t('collectionViewDetails')}
              </span>
            </div>
          ))}
        </div>

        <div className="text-sm text-muted">
          {t('collectionsTotalLanguages', { count: collections.length })}
        </div>
      </div>

      {showModal && selectedCollection && user && (
        <CollectionDetailsModal
          collection={selectedCollection}
          slug={slug}
          setId={setId}
          user={user}
          onClose={handleCloseModal}
        />
      )}
    </>
  );
}
