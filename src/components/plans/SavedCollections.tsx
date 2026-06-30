'use client';

import dynamic from 'next/dynamic';
import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { CollectionData } from './CollectionModal';

const CollectionModal = dynamic(() => import('./CollectionModal'), {
  ssr: false,
});

interface SavedCollectionsProps {
  userId: string;
  collections: CollectionData[];
  onSelect?: (collectionId: number) => void;
  deleteCollection: (userId: string, collectionId: number) => Promise<void>;
  addCollection: (userId: string, coll: { id: number; title: string; slug: string }) => Promise<void>;
  updateCollection: (userId: string, collectionId: number, data: { title: string }) => Promise<void>;
  fetchCollectionInfo: (setId: number) => Promise<{ valid: boolean; title?: string; slug?: string; error?: string }>;
  addDiscoveredCollection?: (id: number, slug: string, title: string) => void;
}

export default function SavedCollections({
  userId,
  collections,
  onSelect,
  deleteCollection,
  addCollection,
  updateCollection,
  fetchCollectionInfo,
  addDiscoveredCollection,
}: SavedCollectionsProps) {
  const t = useTranslations('plans');
  const [managing, setManaging] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingCollection, setEditingCollection] = useState<CollectionData | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const sortedCollections = useMemo(
    () => [...collections].sort((a, b) => a.title.localeCompare(b.title)),
    [collections]
  );

  function openAddModal() {
    setEditingCollection(null);
    setShowModal(true);
  }

  function openEditModal(collection: CollectionData) {
    setEditingCollection(collection);
    setShowModal(true);
  }

  async function handleDelete(collectionId: number) {
    if (deletingId) return;

    setDeletingId(collectionId);
    try {
      await deleteCollection(userId, collectionId);
    } catch (err) {
      console.error('[saved-collections] failed to delete collection', { collectionId, err });
    } finally {
      setDeletingId(null);
    }
  }

  function handleModalClose() {
    setShowModal(false);
    setEditingCollection(null);
  }

  return (
    <>
      {sortedCollections.length === 0 ? (
        <div className="yv-rise-in space-y-3 py-2 text-center">
          <p className="text-sm text-muted">{t('savedCollectionList.emptyState')}</p>
          <button type="button" className="yv-button-ghost" onClick={openAddModal}>
            {t('savedCollectionList.addCollection')}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <ul className="flex flex-wrap gap-2">
            {sortedCollections.map((collection, index) => (
              <li key={collection.id} className="yv-rise-in" style={{ animationDelay: `${index * 40}ms` }}>
                <span className="inline-flex items-center">
                  <button
                    type="button"
                    className={`yv-pill yv-card-lift hover:border-[rgba(18,18,18,0.4)] hover:text-charcoal ${
                      managing ? '!rounded-e-none !border-e-0' : ''
                    }`}
                    aria-label={t('savedCollectionList.loadAriaLabel', { title: collection.title, id: collection.id })}
                    onClick={() => onSelect?.(collection.id)}
                  >
                    <span className="font-medium text-charcoal">{collection.title}</span>
                    <span className="text-xs text-muted">{collection.id}</span>
                  </button>
                  {managing && (
                    <span className="yv-scale-in inline-flex h-full items-stretch">
                      <button
                        type="button"
                        className="border border-e-0 border-border bg-cream px-2.5 text-xs font-semibold text-muted hover:text-charcoal"
                        aria-label={t('savedCollectionList.editAriaLabel', { title: collection.title })}
                        onClick={() => openEditModal(collection)}
                      >
                        {t('savedCollectionList.editButton')}
                      </button>
                      <button
                        type="button"
                        className="rounded-e-full border border-border bg-cream px-2.5 text-xs font-semibold text-[var(--yv-brand)] hover:text-[var(--yv-brand-hover)] disabled:opacity-50"
                        aria-label={t('savedCollectionList.deleteAriaLabel', { title: collection.title })}
                        disabled={deletingId === collection.id}
                        onClick={() => void handleDelete(collection.id)}
                      >
                        {deletingId === collection.id ? '…' : t('savedCollectionList.deleteButton')}
                      </button>
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="text-xs font-semibold text-muted underline underline-offset-2 hover:text-charcoal"
              onClick={() => setManaging(!managing)}
            >
              {managing ? t('savedCollectionList.doneButton') : t('savedCollectionList.manageButton')}
            </button>
            <button
              type="button"
              className="text-xs font-semibold text-muted underline underline-offset-2 hover:text-charcoal"
              onClick={openAddModal}
            >
              {t('savedCollectionList.addCollectionLink')}
            </button>
          </div>
        </div>
      )}

      {showModal && (
        <CollectionModal
          userId={userId}
          editCollection={editingCollection}
          onClose={handleModalClose}
          addCollection={addCollection}
          updateCollection={updateCollection}
          fetchCollectionInfo={fetchCollectionInfo}
          addDiscoveredCollection={addDiscoveredCollection}
        />
      )}
    </>
  );
}
