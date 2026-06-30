'use client';

import { useRef, useState, useCallback, useEffect } from 'react';
import type { ChangeEvent } from 'react';
import { useTranslations } from 'next-intl';
import { usePrayerYamlImport } from '@/hooks/use-prayer-yaml-import';

const TITLE_MAX_LENGTH = 50;

interface PrayerYamlImporterProps {
  utmMedium: string;
  utmSource: string;
  utmCampaign: string;
}

export default function PrayerYamlImporter({
  utmMedium,
  utmSource,
  utmCampaign,
}: PrayerYamlImporterProps) {
  const t = useTranslations('prayer');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showLiquid, setShowLiquid] = useState(false);
  const [expandedLanguages, setExpandedLanguages] = useState<Set<string>>(new Set());
  const [copiedLanguage, setCopiedLanguage] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedLiquid, setCopiedLiquid] = useState(false);
  const copyDeeplinkTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyAllTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyLiquidTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyDeeplinkTimeoutRef.current) clearTimeout(copyDeeplinkTimeoutRef.current);
      if (copyAllTimeoutRef.current) clearTimeout(copyAllTimeoutRef.current);
      if (copyLiquidTimeoutRef.current) clearTimeout(copyLiquidTimeoutRef.current);
    };
  }, []);

  const {
    computedPrayers,
    parseErrors,
    isDragOver,
    liquidTemplate,
    tsvExport,
    handleFiles,
    updatePrayerTitle,
    removePrayer,
    clearAll,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  } = usePrayerYamlImport({ utmMedium, utmSource, utmCampaign });

  const handleFileInput = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files ?? []);
      await handleFiles(files);
      e.target.value = '';
    },
    [handleFiles],
  );

  const toggleExpand = useCallback((language: string) => {
    setExpandedLanguages((prev) => {
      const next = new Set(prev);
      if (next.has(language)) {
        next.delete(language);
      } else {
        next.add(language);
      }
      return next;
    });
  }, []);

  const copyDeeplink = useCallback(async (language: string, deeplink: string) => {
    try {
      await navigator.clipboard.writeText(deeplink);
      setCopiedLanguage(language);
      if (copyDeeplinkTimeoutRef.current) clearTimeout(copyDeeplinkTimeoutRef.current);
      copyDeeplinkTimeoutRef.current = setTimeout(() => setCopiedLanguage(null), 1500);
    } catch {
      // clipboard not available
    }
  }, []);

  const copyAllLinks = useCallback(async () => {
    const allText = computedPrayers.map((p) => p.deeplink).join('\n');
    try {
      await navigator.clipboard.writeText(allText);
      setCopiedAll(true);
      if (copyAllTimeoutRef.current) clearTimeout(copyAllTimeoutRef.current);
      copyAllTimeoutRef.current = setTimeout(() => setCopiedAll(false), 1500);
    } catch {
      // clipboard not available
    }
  }, [computedPrayers]);

  const copyLiquid = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(liquidTemplate);
      setCopiedLiquid(true);
      if (copyLiquidTimeoutRef.current) clearTimeout(copyLiquidTimeoutRef.current);
      copyLiquidTimeoutRef.current = setTimeout(() => setCopiedLiquid(false), 1500);
    } catch {
      // clipboard not available
    }
  }, [liquidTemplate]);

  const downloadTsv = useCallback(() => {
    const blob = new Blob([tsvExport], { type: 'text/tab-separated-values' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'prayer-deeplinks.tsv';
    a.click();
    URL.revokeObjectURL(url);
  }, [tsvExport]);

  const hasContent = computedPrayers.length > 0 || parseErrors.length > 0;

  return (
    <div className="space-y-4">
      {/* Drop Zone */}
      <div
        className={`yv-panel yv-section-tight border-2 border-dashed transition-colors ${
          isDragOver
            ? 'border-charcoal bg-[rgba(18,18,18,0.04)]'
            : 'border-[var(--yv-border-interactive)]'
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <div className="text-3xl" aria-hidden="true">
            &#x1F4C2;
          </div>
          <div>
            <p className="font-semibold text-charcoal">{t('importDropZoneHeading')}</p>
            <p className="yv-subtle mt-1">
              {/* File suffix examples are code-formatted inline; kept outside ICU to avoid JSX-in-ICU type errors. */}
              {t.rich('importDropZoneBody', {
                enExample: (chunks) => <code className="text-xs">{chunks}</code>,
                esExample: (chunks) => <code className="text-xs">{chunks}</code>,
              })}
            </p>
          </div>
          <button
            type="button"
            className="yv-button-primary"
            onClick={() => fileInputRef.current?.click()}
          >
            {t('importBrowseFiles')}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".yml,.yaml"
            multiple
            className="sr-only"
            onChange={handleFileInput}
          />
        </div>
      </div>

      {/* Parse Errors */}
      {parseErrors.length > 0 && (
        <div className="space-y-2">
          {parseErrors.map((err, i) => (
            <div key={i} className="yv-banner yv-banner-error">
              <span className="font-semibold">{err.filename}:</span> {err.error}
            </div>
          ))}
        </div>
      )}

      {/* Bulk Actions */}
      {computedPrayers.length > 0 && (
        <div className="yv-panel yv-section-tight">
          <div className="flex flex-wrap items-center gap-2">
            <span className="yv-chip">
              {t('importLanguagesChip', { count: computedPrayers.length })}
            </span>
            <button type="button" className="yv-button-primary" onClick={copyAllLinks}>
              {copiedAll ? t('importCopiedAll') : t('importCopyAllLinks')}
            </button>
            <button type="button" className="yv-button-ghost" onClick={downloadTsv}>
              {t('importDownloadTsv')}
            </button>
            <button
              type="button"
              className="yv-button-ghost"
              onClick={() => setShowLiquid((v) => !v)}
            >
              {showLiquid ? t('importHideLiquid') : t('importGenerateLiquid')}
            </button>
            <button type="button" className="yv-button-ghost" onClick={clearAll}>
              {t('importClearAll')}
            </button>
          </div>

          {/* Braze Liquid Output */}
          {showLiquid && liquidTemplate && (
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <span className="yv-label">{t('importLiquidTemplateLabel')}</span>
                <button
                  type="button"
                  className="yv-button-ghost !px-3 !py-2 text-xs"
                  onClick={copyLiquid}
                >
                  {copiedLiquid ? t('importCopiedLiquid') : t('importCopyLiquid')}
                </button>
              </div>
              <pre className="yv-code overflow-x-auto whitespace-pre p-4 text-xs leading-relaxed">
                {liquidTemplate}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* Per-Language Cards */}
      {computedPrayers.length > 0 && (
        <div className="space-y-3">
          {computedPrayers.map((prayer) => {
            const isExpanded = expandedLanguages.has(prayer.language);
            const isCopied = copiedLanguage === prayer.language;
            const previewChars = 160;
            const needsTruncation = prayer.description.length > previewChars;
            const displayDescription =
              isExpanded || !needsTruncation
                ? prayer.description
                : prayer.description.slice(0, previewChars) + '…';

            return (
              <div key={prayer.language} className="yv-result-card">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="yv-chip">{prayer.language}</span>
                    <span className="text-sm text-[#666]">{prayer.languageName}</span>
                    <span className="yv-subtle text-xs">
                      campaign: <code className="text-xs">{prayer.campaign}</code>
                    </span>
                  </div>
                  <button
                    type="button"
                    className="yv-button-ghost !px-3 !py-2 text-xs text-[--color-orange-40]"
                    onClick={() => removePrayer(prayer.language)}
                    aria-label={t('importRemoveAriaLabel', { languageName: prayer.languageName })}
                  >
                    {t('importRemoveButton')}
                  </button>
                </div>

                {/* Editable Title */}
                <div className="mt-3 yv-field">
                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor={`title-${prayer.language}`}
                      className="yv-label"
                    >
                      {t('importTitleLabel')}
                    </label>
                    <span className="yv-subtle">
                      {prayer.title.length}/{TITLE_MAX_LENGTH}
                    </span>
                  </div>
                  <input
                    id={`title-${prayer.language}`}
                    className="yv-input"
                    value={prayer.title}
                    maxLength={TITLE_MAX_LENGTH}
                    onChange={(e) => updatePrayerTitle(prayer.language, e.target.value)}
                  />
                </div>

                {/* Body Preview */}
                <div className="mt-3">
                  <p className="yv-label mb-1">{t('importBodyPreviewLabel')}</p>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#444]">
                    {displayDescription}
                  </p>
                  {needsTruncation && (
                    <button
                      type="button"
                      className="mt-1 text-xs font-semibold text-charcoal"
                      onClick={() => toggleExpand(prayer.language)}
                    >
                      {isExpanded ? t('importShowLess') : t('importShowMore')}
                    </button>
                  )}
                </div>

                {/* Deeplink */}
                <div className="mt-3 space-y-1">
                  <div className="flex items-center justify-between gap-3">
                    <span className="yv-label">{t('importDeeplinkLabel')}</span>
                    <span
                      className={`text-xs font-medium ${
                        prayer.exceedsBeaconLimit ? 'text-[--color-amber-30]' : 'text-[--color-green-40]'
                      }`}
                    >
                      {t('importDeeplinkChars', { count: prayer.deeplinkLength })}
                      {prayer.exceedsBeaconLimit && t('importDeeplinkExceedsLimit')}
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <textarea
                      className="yv-textarea min-h-16 flex-1 font-mono text-xs"
                      value={prayer.deeplink}
                      readOnly
                    />
                    <button
                      type="button"
                      className="yv-button-ghost !px-3 !py-2 text-xs"
                      onClick={() => copyDeeplink(prayer.language, prayer.deeplink)}
                    >
                      {isCopied ? t('importDeeplinkCopied') : t('importDeeplinkCopy')}
                    </button>
                  </div>
                  {prayer.exceedsBeaconLimit && (
                    <p className="text-xs text-[--color-amber-30]">
                      {t('importBeaconWarning')}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Empty State */}
      {!hasContent && (
        <p className="yv-subtle text-center">
          {t('importEmptyState')}
        </p>
      )}
    </div>
  );
}
