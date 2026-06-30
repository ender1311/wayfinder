'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { useDeeplinkModal } from '@/hooks/use-deeplink-modal';
import type { AuthUser } from '@/lib/auth-user';
import { useLanguageName } from '@/hooks/use-language-name';
import DeeplinkModal from './DeeplinkModal';

interface CollectionInfo {
  language: string;
  collection_id: string;
  url: string;
}

interface CollectionDetailsModalProps {
  collection: CollectionInfo;
  slug: string;
  setId: number;
  user: AuthUser;
  onClose: () => void;
}

export default function CollectionDetailsModal({
  collection,
  slug,
  setId,
  user,
  onClose,
}: CollectionDetailsModalProps) {
  const t = useTranslations('plans');
  const resolveName = useLanguageName();

  const config = useMemo(
    () => ({
      primaryUrl: collection.url,
      branch: {
        campaign: `collection-${slug}-${collection.language}`,
        channel: 'wayfinder-next',
        feature: 'plan-collections',
        tags: ['wayfinder-next', 'collection', slug, collection.language],
        data: { set_id: setId, slug, language: collection.language },
      },
      save: {
        source: 'collection' as const,
        title: resolveName(collection.language),
      },
      qrFilename: `qr-collection-${slug}-${collection.language}.png`,
    }),
    // resolveName is stable across renders (identity changes only on locale switch)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [collection.url, collection.language, slug, setId],
  );

  const { state, qrContainerRef } = useDeeplinkModal(config, user.uid);

  const header = (
    <div>
      <h2 id="modal-title" className="text-lg font-semibold tracking-[-0.03em] text-charcoal">
        {resolveName(collection.language)}
      </h2>
      <p className="text-xs text-muted">
        {t('collectionDetailsModal.idSetLabel', { collectionId: collection.collection_id, slug })}
      </p>
    </div>
  );

  return (
    <DeeplinkModal
      primaryUrl={collection.url}
      urlLabel={t('collectionDetailsModal.urlLabel')}
      header={header}
      state={state}
      qrContainerRef={qrContainerRef}
      onClose={onClose}
    />
  );
}
