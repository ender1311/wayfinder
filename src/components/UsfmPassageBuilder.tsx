'use client';

import { useTranslations } from 'next-intl';
import VersionManager from '@/components/VersionManager';
import type { Version } from '@/types/version';
import { BOOKS } from '@/lib/data/home-page-data';

interface UsfmPassageBuilderProps {
  idPrefix: string;
  versionsSorted: Version[];
  versionId: string;
  onVersionChange: (id: string) => void;
  addVersion: (version: Omit<Version, 'createdAt'>) => Promise<void>;
  updateVersion: (versionId: string, data: { name: string }) => Promise<void>;
  deleteVersion: (versionId: string) => Promise<void>;
  fetchVersionInfo: (
    versionId: string,
  ) => Promise<{ valid: boolean; name?: string; error?: string }>;
  selBook: string;
  selChapter: string;
  selFrom: string;
  selTo: string;
  setSelBook: (v: string) => void;
  setSelChapter: (v: string) => void;
  setSelFrom: (v: string) => void;
  setSelTo: (v: string) => void;
  onReset: () => void;
}

export default function UsfmPassageBuilder({
  idPrefix,
  versionsSorted,
  versionId,
  onVersionChange,
  addVersion,
  updateVersion,
  deleteVersion,
  fetchVersionInfo,
  selBook,
  selChapter,
  selFrom,
  selTo,
  setSelBook,
  setSelChapter,
  setSelFrom,
  setSelTo,
  onReset,
}: UsfmPassageBuilderProps) {
  const t = useTranslations('books');
  const tUsfm = useTranslations('usfm');
  const id = (suffix: string) => `${idPrefix}-${suffix}`;

  return (
    <>
      <div>
        <span className="yv-label">{tUsfm('versesLabel')}</span>
        <p className="mt-1 text-sm text-muted">
          {tUsfm('versesHelper')}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="yv-field">
          <label className="yv-subtle" htmlFor={id('version-select')}>{tUsfm('bibleVersionLabel')}</label>
          <select
            id={id('version-select')}
            className="yv-input yv-select"
            value={versionId}
            onChange={(e) => onVersionChange(e.target.value)}
          >
            {versionsSorted.map((v) => (
              <option key={v.id} value={v.id}>{v.name}</option>
            ))}
          </select>
          <VersionManager
            versions={versionsSorted}
            addVersion={addVersion}
            updateVersion={updateVersion}
            deleteVersion={deleteVersion}
            fetchVersionInfo={fetchVersionInfo}
          />
        </div>
        <div className="yv-field">
          <label className="yv-subtle" htmlFor={id('book-select')}>{tUsfm('bookLabel')}</label>
          <select
            id={id('book-select')}
            className="yv-input yv-select"
            value={selBook}
            onChange={(e) => setSelBook(e.target.value)}
          >
            <option value="">{tUsfm('bookSelectDefault')}</option>
            {BOOKS.map((b) => (
              <option key={b.code} value={b.code}>{t(b.code)}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="yv-field">
          <label className="yv-subtle" htmlFor={id('chapter')}>{tUsfm('chapterLabel')}</label>
          <input
            id={id('chapter')}
            className="yv-input"
            inputMode="numeric"
            placeholder={tUsfm('chapterPlaceholder')}
            value={selChapter}
            onChange={(e) => setSelChapter(e.target.value)}
          />
        </div>
        <div className="yv-field">
          <label className="yv-subtle" htmlFor={id('verse-start')}>{tUsfm('verseStartLabel')}</label>
          <input
            id={id('verse-start')}
            className="yv-input"
            inputMode="numeric"
            placeholder={tUsfm('verseStartPlaceholder')}
            value={selFrom}
            onChange={(e) => setSelFrom(e.target.value)}
          />
        </div>
        <div className="yv-field">
          <label className="yv-subtle" htmlFor={id('verse-end')}>{tUsfm('verseEndLabel')}</label>
          <input
            id={id('verse-end')}
            className="yv-input"
            inputMode="numeric"
            placeholder={tUsfm('verseEndPlaceholder')}
            value={selTo}
            disabled={!selFrom}
            onChange={(e) => setSelTo(e.target.value)}
          />
        </div>
      </div>

      <div className="flex items-center justify-end">
        <button
          type="button"
          className="yv-button-ghost !px-4 !py-3 text-xs"
          onClick={onReset}
        >
          {tUsfm('resetButton')}
        </button>
      </div>
    </>
  );
}
