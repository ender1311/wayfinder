'use client';

import dynamic from 'next/dynamic';
import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { Version } from '@/types/version';

const VersionModal = dynamic(() => import('./VersionModal'), {
  ssr: false,
});

interface VersionManagerProps {
  versions: Version[];
  addVersion: (version: Omit<Version, 'createdAt'>) => Promise<void>;
  updateVersion: (versionId: string, data: { name: string }) => Promise<void>;
  deleteVersion: (versionId: string) => Promise<void>;
  fetchVersionInfo: (
    versionId: string,
  ) => Promise<{ valid: boolean; name?: string; error?: string }>;
}

export default function VersionManager({
  versions,
  addVersion,
  updateVersion,
  deleteVersion,
  fetchVersionInfo,
}: VersionManagerProps) {
  const t = useTranslations('versions');
  const [expanded, setExpanded] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingVersion, setEditingVersion] = useState<Version | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const sortedVersions = useMemo(
    () => [...versions].sort((a, b) => a.name.localeCompare(b.name)),
    [versions],
  );

  function handleAddClick() {
    setEditingVersion(null);
    setShowModal(true);
  }

  function handleEditClick(version: Version) {
    setEditingVersion(version);
    setShowModal(true);
  }

  async function handleDeleteClick(versionId: string) {
    if (deletingId) return;

    setDeletingId(versionId);
    try {
      await deleteVersion(versionId);
    } catch (err) {
      console.error('Failed to delete version:', err);
    } finally {
      setDeletingId(null);
    }
  }

  function handleModalClose() {
    setShowModal(false);
    setEditingVersion(null);
  }

  return (
    <>
      <div className="space-y-2">
        <button
          type="button"
          className="flex items-center gap-2 text-sm font-semibold text-muted hover:text-charcoal"
          onClick={() => setExpanded(!expanded)}
        >
          <span className={`inline-block w-4 text-center transition-transform ${expanded ? 'rotate-90' : ''}`}>
            &#9656;
          </span>
          {t('manageHeading')}
        </button>

        {expanded && (
          <div className="rounded-[var(--yv-radius-card)] border border-border bg-cream">
            {sortedVersions.length === 0 ? (
              <div className="p-3 text-sm text-muted">
                {t('emptyState')}
              </div>
            ) : (
              <ul className="divide-y divide-[rgba(18,18,18,0.08)]">
                {sortedVersions.map((version) => (
                  <li key={version.id} className="flex items-center justify-between px-3 py-2">
                    <span className="text-sm text-muted">
                      {version.name}
                      <span className="text-muted"> ({version.id})</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        className="text-xs font-semibold text-muted hover:text-charcoal"
                        onClick={() => handleEditClick(version)}
                      >
                        {t('edit')}
                      </button>
                      <button
                        type="button"
                        className="text-xs font-semibold text-[var(--yv-brand)] hover:text-[var(--yv-brand-hover)] disabled:opacity-50"
                        disabled={deletingId === version.id}
                        onClick={() => handleDeleteClick(version.id)}
                      >
                        {deletingId === version.id ? t('deleting') : t('delete')}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div className="border-t border-border px-3 py-2">
              <button
                type="button"
                className="inline-flex items-center gap-1 text-sm font-semibold text-charcoal"
                onClick={handleAddClick}
              >
                <span>+</span> {t('addVersion')}
              </button>
            </div>
          </div>
        )}
      </div>

      {showModal && (
        <VersionModal
          editVersion={editingVersion}
          onClose={handleModalClose}
          addVersion={addVersion}
          updateVersion={updateVersion}
          fetchVersionInfo={fetchVersionInfo}
        />
      )}
    </>
  );
}
