'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { COLLECTION_PRESETS } from '@/lib/data/collections';

export interface CollectionData {
  id: number;
  title: string;
  slug: string;
  createdAt?: unknown;
}

interface CollectionModalProps {
  userId: string;
  editCollection: CollectionData | null;
  onClose: () => void;
  onSaved?: () => void;
  // Store action callbacks - passed from parent to decouple from specific store implementation
  addCollection: (userId: string, coll: { id: number; title: string; slug: string }) => Promise<void>;
  updateCollection: (userId: string, collectionId: number, data: { title: string }) => Promise<void>;
  fetchCollectionInfo: (setId: number) => Promise<{ valid: boolean; title?: string; slug?: string; error?: string }>;
  addDiscoveredCollection?: (id: number, slug: string, title: string) => void;
}

const formControlClass =
  'w-full rounded-[var(--yv-radius-standard)] border border-border bg-cream px-3 py-2 text-sm text-charcoal placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-[rgba(59,130,246,0.5)] focus:border-[rgba(59,130,246,0.45)]';


function toggleButtonClass(active: boolean) {
  return `rounded-[var(--yv-radius-standard)] px-3 py-1.5 text-sm font-normal transition ${
    active
      ? 'bg-ink text-off-white'
      : 'bg-[rgba(18,18,18,0.04)] text-muted hover:bg-[rgba(18,18,18,0.06)]'
  }`;
}

export default function CollectionModal({
  userId,
  editCollection,
  onClose,
  onSaved,
  addCollection,
  updateCollection,
  fetchCollectionInfo,
  addDiscoveredCollection,
}: CollectionModalProps) {
  const [inputMode, setInputMode] = useState<'select' | 'manual'>('select');
  const [selectedPresetId, setSelectedPresetId] = useState('');
  const [collectionId, setCollectionId] = useState(editCollection ? String(editCollection.id) : '');
  const [collectionTitle, setCollectionTitle] = useState(editCollection?.title || '');
  const [saving, setSaving] = useState(false);
  const [validating, setValidating] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const t = useTranslations('plans');

  // Resolve a preset's display title from the catalog when available,
  // falling back to the stored English title.
  function localizedPresetTitle(slug: string, title: string): string {
    const key = `collections.${slug}.title`;
    return t.has(key) ? t(key) : title;
  }

  const isEditing = editCollection !== null;
  const isBusy = saving || validating;
  const canSubmit = isEditing
    ? collectionTitle.trim() !== '' && !isBusy
    : inputMode === 'select'
      ? selectedPresetId !== '' && !isBusy
      : String(collectionId).trim() !== '' && !isBusy;

  const handleCancel = useCallback(() => {
    onClose();
  }, [onClose]);

  useEffect(() => {
    function handleKeydown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        handleCancel();
      }
    }
    window.addEventListener('keydown', handleKeydown);
    return () => window.removeEventListener('keydown', handleKeydown);
  }, [handleCancel]);

  function switchMode(mode: 'select' | 'manual') {
    setInputMode(mode);
    setError('');
    setStatusMessage('');
    if (mode === 'select') {
      setCollectionId('');
    } else {
      setSelectedPresetId('');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setStatusMessage('');

    if (isEditing) {
      if (!collectionTitle.trim()) {
        setError(t('collectionModal.errorDisplayNameRequired'));
        return;
      }

      setSaving(true);
      try {
        await updateCollection(userId, editCollection!.id, { title: collectionTitle.trim() });
        onSaved?.();
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : t('collectionModal.errorFailedSave'));
      } finally {
        setSaving(false);
      }
    } else if (inputMode === 'select') {
      const preset = COLLECTION_PRESETS.find((p) => String(p.id) === selectedPresetId);
      if (!preset) {
        setError(t('collectionModal.errorSelectCollection'));
        return;
      }

      setSaving(true);
      try {
        await addCollection(userId, {
          id: preset.id,
          title: preset.title,
          slug: preset.slug,
        });
        onSaved?.();
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : t('collectionModal.errorFailedAdd'));
      } finally {
        setSaving(false);
      }
    } else {
      // Manual entry
      const idNum = parseInt(String(collectionId).trim(), 10);
      if (!idNum || idNum <= 0) {
        setError(t('collectionModal.errorValidSetId'));
        return;
      }

      // Check if this ID exists in presets first
      const preset = COLLECTION_PRESETS.find((p) => p.id === idNum);
      if (preset) {
        setSaving(true);
        try {
          await addCollection(userId, {
            id: preset.id,
            title: preset.title,
            slug: preset.slug,
          });
          onSaved?.();
          onClose();
        } catch (err) {
          setError(err instanceof Error ? err.message : t('collectionModal.errorFailedAdd'));
        } finally {
          setSaving(false);
        }
        return;
      }

      // Unknown ID - validate via API
      setValidating(true);
      setStatusMessage(t('collectionModal.validatingStatus'));

      try {
        const result = await fetchCollectionInfo(idNum);

        if (!result.valid) {
          setError(result.error || t('collectionModal.errorInvalidId'));
          setValidating(false);
          setStatusMessage('');
          return;
        }

        const resultSlug = result.slug || `collection-${idNum}`;
        const title = result.title || `Collection ${idNum}`;

        setValidating(false);
        setSaving(true);
        setStatusMessage(t('collectionModal.addingStatus'));

        await addCollection(userId, {
          id: idNum,
          title: title,
          slug: resultSlug,
        });

        // Also add to global master list for all users (fire-and-forget).
        if (addDiscoveredCollection) {
          addDiscoveredCollection(idNum, resultSlug, title);
        }

        onSaved?.();
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : t('collectionModal.errorFailedAdd'));
      } finally {
        setSaving(false);
        setValidating(false);
        setStatusMessage('');
      }
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      role="dialog"
      aria-modal="true"
      tabIndex={-1}
      onClick={(e) => { if (e.target === e.currentTarget) handleCancel(); }}
    >
      <div className="w-full max-w-md rounded-[var(--yv-radius-card)] border border-border bg-cream p-6">
        <h2 className="mb-4 text-lg font-semibold text-charcoal">
          {isEditing ? t('collectionModal.editTitle') : t('collectionModal.addTitle')}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isEditing ? (
            <>
              <div className="space-y-1">
                <label className="text-sm font-medium text-charcoal" htmlFor="collection-id">
                  {t('collectionModal.setIdLabel')}
                </label>
                <input
                  id="collection-id"
                  className={`${formControlClass} bg-[rgba(18,18,18,0.04)]`}
                  value={collectionId}
                  disabled
                />
              </div>

              <div className="space-y-1">
                <label className="text-sm font-medium text-charcoal" htmlFor="collection-title">
                  {t('collectionModal.displayNameLabel')}
                </label>
                <input
                  id="collection-title"
                  className={formControlClass}
                  placeholder={t('collectionModal.displayNamePlaceholder')}
                  value={collectionTitle}
                  onChange={(e) => setCollectionTitle(e.target.value)}
                />
              </div>
            </>
          ) : (
            <>
              {/* Mode toggle */}
              <div className="flex gap-2">
                <button
                  type="button"
                  className={toggleButtonClass(inputMode === 'select')}
                  onClick={() => switchMode('select')}
                  disabled={saving}
                >
                  {t('collectionModal.chooseFromList')}
                </button>
                <button
                  type="button"
                  className={toggleButtonClass(inputMode === 'manual')}
                  onClick={() => switchMode('manual')}
                  disabled={saving}
                >
                  {t('collectionModal.enterManually')}
                </button>
              </div>

              {inputMode === 'select' ? (
                <div className="space-y-1">
                  <label className="text-sm font-medium text-charcoal" htmlFor="preset-select">
                    {t('collectionModal.collectionLabel')}
                  </label>
                  <select
                    id="preset-select"
                    className={formControlClass}
                    value={selectedPresetId}
                    onChange={(e) => setSelectedPresetId(e.target.value)}
                    disabled={saving}
                  >
                    <option value="">{t('collectionModal.selectPlaceholder')}</option>
                    {COLLECTION_PRESETS.map((preset) => (
                      <option key={preset.id} value={String(preset.id)}>
                        {localizedPresetTitle(preset.slug, preset.title)} ({preset.id})
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-muted">
                    {t('collectionModal.collectionsAvailable', { count: COLLECTION_PRESETS.length })}
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <label className="text-sm font-medium text-charcoal" htmlFor="collection-id-manual">
                    {t('collectionModal.setIdLabel')}
                  </label>
                  <input
                    id="collection-id-manual"
                    className={formControlClass}
                    placeholder={t('collectionModal.setIdPlaceholder')}
                    value={collectionId}
                    onChange={(e) => setCollectionId(e.target.value)}
                    type="number"
                    min="1"
                    disabled={saving}
                  />
                  <p className="text-xs text-muted">
                    {t('collectionModal.cassiHint')}{' '}
                    <a
                      href="https://cassi.thewardro.be/collections"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-charcoal underline hover:text-[var(--yv-brand)]"
                    >
                      {t('collectionModal.cassiLinkText')}
                    </a>
                  </p>
                </div>
              )}
            </>
          )}

          {statusMessage && (
            <p className="text-sm text-blue-800">{statusMessage}</p>
          )}

          {error && (
            <p className="text-sm text-orange-40">{error}</p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" className="yv-button-secondary" onClick={handleCancel} disabled={isBusy}>
              {t('collectionModal.cancel')}
            </button>
            <button type="submit" className="yv-button-primary" disabled={!canSubmit}>
              {validating
                ? t('collectionModal.validating')
                : saving
                  ? (isEditing ? t('collectionModal.saving') : t('collectionModal.adding'))
                  : (isEditing ? t('collectionModal.save') : t('collectionModal.addCollection'))
              }
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
