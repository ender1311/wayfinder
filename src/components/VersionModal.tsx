'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import type { Version } from '@/types/version';

interface VersionModalProps {
  editVersion: Version | null;
  onClose: () => void;
  onSaved?: () => void;
  addVersion: (version: Omit<Version, 'createdAt'>) => Promise<void>;
  updateVersion: (versionId: string, data: { name: string }) => Promise<void>;
  fetchVersionInfo: (
    versionId: string,
  ) => Promise<{ valid: boolean; name?: string; error?: string }>;
}

const formControlClass =
  'w-full rounded-[var(--yv-radius-standard)] border border-border bg-cream px-3 py-2 text-sm text-charcoal placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-[rgba(59,130,246,0.5)] focus:border-[rgba(59,130,246,0.45)]';


export default function VersionModal({
  editVersion,
  onClose,
  onSaved,
  addVersion,
  updateVersion,
  fetchVersionInfo,
}: VersionModalProps) {
  const t = useTranslations('versions.modal');
  const tCommon = useTranslations('common');
  const [versionId, setVersionId] = useState(editVersion?.id || '');
  const [versionName, setVersionName] = useState(editVersion?.name || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const isEditing = editVersion !== null;
  const canSubmit = isEditing
    ? versionName.trim() !== '' && !saving
    : versionId.trim() !== '' && !saving;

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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (isEditing) {
      if (!versionName.trim()) {
        setError(t('errorNameRequired'));
        return;
      }

      setSaving(true);
      try {
        await updateVersion(editVersion!.id, { name: versionName.trim() });
        onSaved?.();
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : t('errorFailedSave'));
      } finally {
        setSaving(false);
      }
    } else {
      if (!versionId.trim()) {
        setError(t('errorIdRequired'));
        return;
      }

      setSaving(true);

      try {
        const result = await fetchVersionInfo(versionId.trim());

        if (!result.valid) {
          setError(result.error || t('errorInvalidId'));
          setSaving(false);
          return;
        }

        const fetchedName = result.name || `Version ${versionId}`;

        await addVersion({
          id: versionId.trim(),
          name: fetchedName,
        });
        onSaved?.();
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : t('errorFailedAdd'));
      } finally {
        setSaving(false);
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
          {isEditing ? t('editHeading') : t('addHeading')}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isEditing ? (
            <>
              <div className="space-y-1">
                <label className="text-sm font-medium text-charcoal" htmlFor="version-id">
                  {t('versionIdLabel')}
                </label>
                <input
                  id="version-id"
                  className={`${formControlClass} bg-[rgba(18,18,18,0.04)]`}
                  value={versionId}
                  disabled
                />
              </div>

              <div className="space-y-1">
                <label className="text-sm font-medium text-charcoal" htmlFor="version-name">
                  {t('displayNameLabel')}
                </label>
                <input
                  id="version-name"
                  className={formControlClass}
                  placeholder={t('displayNamePlaceholder')}
                  value={versionName}
                  onChange={(e) => setVersionName(e.target.value)}
                />
              </div>
            </>
          ) : (
            <div className="space-y-1">
              <label className="text-sm font-medium text-charcoal" htmlFor="version-id">
                {t('versionIdLabel')}
              </label>
              <input
                id="version-id"
                className={formControlClass}
                placeholder={t('versionIdPlaceholder')}
                value={versionId}
                onChange={(e) => setVersionId(e.target.value)}
              />
              <p
                className="text-xs text-muted"
                dangerouslySetInnerHTML={{ __html: t('versionIdHint') }}
              />
            </div>
          )}

          {error && (
            <p className="text-sm text-orange-40">{error}</p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" className="yv-button-secondary" onClick={handleCancel}>
              {tCommon('cancel')}
            </button>
            <button type="submit" className="yv-button-primary" disabled={!canSubmit}>
              {saving
                ? (isEditing ? t('saving') : t('adding'))
                : (isEditing ? tCommon('save') : t('addHeading'))
              }
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
