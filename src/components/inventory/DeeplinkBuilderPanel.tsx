'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useTranslations } from 'next-intl';
import UsfmPassageBuilder from '@/components/UsfmPassageBuilder';
import { useUsfmBuilder } from '@/hooks/use-usfm-builder';
import { generateQrSvg, downloadQrAsPng } from '@/lib/utils/qr';
import { createLatestRequestGuard } from '@/lib/utils/latest-request';
import { createBranchLink } from '@/lib/utils/branch';
import { resolveInventoryUrl } from '@/lib/utils/inventory';
import type { Channel, DeeplinkEntry, DeeplinkParam } from '@/lib/data/deeplink-inventory-data';
import type { Version } from '@/types/version';

const CHANNELS: { value: Channel; labelKey: 'sourceLabels.push' | 'sourceLabels.inApp' | 'sourceLabels.email' }[] = [
  { value: 'push', labelKey: 'sourceLabels.push' },
  { value: 'in-app', labelKey: 'sourceLabels.inApp' },
  { value: 'email', labelKey: 'sourceLabels.email' },
];

function ParamInput({
  param,
  value,
  onChange,
  selectPlaceholder,
  placeholder,
}: {
  param: DeeplinkParam;
  value: string;
  onChange: (v: string) => void;
  selectPlaceholder: string;
  /** Localized placeholder text for text/numeric inputs */
  placeholder?: string;
}) {
  if (param.type === 'select') {
    return (
      <select
        className="yv-input yv-select"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{selectPlaceholder}</option>
        {param.options?.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    );
  }
  return (
    <input
      className="yv-input"
      inputMode={param.type === 'numeric' ? 'numeric' : 'text'}
      placeholder={placeholder ?? param.placeholder ?? `Enter ${param.label.toLowerCase()}`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

interface DeeplinkBuilderPanelProps {
  entry: DeeplinkEntry;
  versions: Version[];
  addVersion: (version: Omit<Version, 'createdAt'>) => Promise<void>;
  updateVersion: (versionId: string, data: { name: string }) => Promise<void>;
  deleteVersion: (versionId: string) => Promise<void>;
  fetchVersionInfo: (versionId: string) => Promise<{ valid: boolean; name?: string; error?: string }>;
}

export default function DeeplinkBuilderPanel({
  entry,
  versions,
  addVersion,
  updateVersion,
  deleteVersion,
  fetchVersionInfo,
}: DeeplinkBuilderPanelProps) {
  const t = useTranslations('inventory');
  const versionsSorted = useMemo(
    () => [...versions].sort((a, b) => a.name.localeCompare(b.name)),
    [versions],
  );

  // versionId is NOT returned by useUsfmBuilder — manage it locally
  const [versionId, setVersionId] = useState('1');
  const {
    selBook, selChapter, selFrom, selTo, liveUsfm,
    setSelBook, setSelChapter, setSelFrom, setSelTo,
    reset: resetUsfm,
  } = useUsfmBuilder();

  const [paramValues, setParamValues] = useState<Record<string, string>>({});
  const [selectedChannel, setSelectedChannel] = useState<Channel>('push');
  const [copied, setCopied] = useState(false);
  const [copiedPattern, setCopiedPattern] = useState(false);
  const [creating, setCreating] = useState(false);
  const [branchUrl, setBranchUrl] = useState<string | null>(null);
  const [branchError, setBranchError] = useState<string | null>(null);
  const [qrSvg, setQrSvg] = useState('');
  const qrContainerRef = useRef<HTMLDivElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyPatternTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const branchRequestGuard = useRef(createLatestRequestGuard());

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (copyPatternTimerRef.current) clearTimeout(copyPatternTimerRef.current);
    };
  }, []);

  // Reset all state when the selected entry changes
  useEffect(() => {
    setParamValues({});
    setSelectedChannel('push');
    setVersionId('1');
    resetUsfm();
    setCopied(false);
    setBranchUrl(null);
    setBranchError(null);
    setQrSvg('');
  }, [entry.id, resetUsfm]);

  const hasUsfmParam = useMemo(
    () => [...entry.requiredParams, ...entry.optionalParams].some((p) => p.type === 'usfm'),
    [entry],
  );

  const allValues = useMemo((): Record<string, string> => {
    const vals: Record<string, string> = { ...paramValues };
    if (hasUsfmParam) {
      vals['version_id'] = versionId;
      vals['USFM'] = liveUsfm;
    }
    return vals;
  }, [paramValues, hasUsfmParam, versionId, liveUsfm]);

  const resolvedUrl = useMemo(
    () => resolveInventoryUrl(entry, allValues, selectedChannel),
    [entry, allValues, selectedChannel],
  );

  const urlHasUnfilledPlaceholders = resolvedUrl.includes('{');

  const setParam = useCallback((key: string, value: string) => {
    setParamValues((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(resolvedUrl);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard permission denied or unavailable — silently ignore
    }
  }, [resolvedUrl]);

  const handleCreateBranchLink = useCallback(async () => {
    if (!resolvedUrl || urlHasUnfilledPlaceholders) return;
    const isCurrent = branchRequestGuard.current.start();
    setCreating(true);
    setBranchError(null);
    setBranchUrl(null);
    setQrSvg('');
    try {
      // createBranchLink takes a BranchLinkParams object, not a plain URL string
      const result = await createBranchLink({
        fallbackUrl: resolvedUrl,
        campaign: entry.id,
        feature: 'deeplink-inventory',
        tags: ['wayfinder-next', 'inventory'],
      });
      if (!isCurrent()) return;
      setBranchUrl(result.url);
      const svg = await generateQrSvg(result.url, 128);
      if (!isCurrent()) return;
      setQrSvg(svg);
    } catch (err) {
      if (isCurrent()) setBranchError(err instanceof Error ? err.message : 'Failed to create Branch link');
    } finally {
      if (isCurrent()) setCreating(false);
    }
  }, [resolvedUrl, urlHasUnfilledPlaceholders, entry.id]);

  const showChannelSelector =
    entry.channelVariants && Object.keys(entry.channelVariants).length > 1;

  // For USFM entries: filter out version_id (handled by UsfmPassageBuilder) and usfm-type params
  const nonUsfmRequired = entry.requiredParams.filter(
    (p) => p.type !== 'usfm' && !(hasUsfmParam && p.key === 'version_id'),
  );
  const nonUsfmOptional = entry.optionalParams.filter((p) => p.type !== 'usfm');

  // ── Localized entry-level text ─────────────────────────────────────────────
  const entryLabelKey = `entries.${entry.id}.label` as Parameters<typeof t>[0];
  const entryDescKey = `entries.${entry.id}.description` as Parameters<typeof t>[0];
  const entryWarningKey = `entries.${entry.id}.warning` as Parameters<typeof t>[0];
  const entryNotesKey = `entries.${entry.id}.notes` as Parameters<typeof t>[0];

  const localizedEntryLabel = t.has(entryLabelKey) ? t(entryLabelKey) : entry.label;
  const localizedEntryDesc = t.has(entryDescKey) ? t(entryDescKey) : entry.description;
  const localizedEntryWarning = entry.warning
    ? (t.has(entryWarningKey) ? t(entryWarningKey) : entry.warning)
    : undefined;
  const localizedEntryNotes = entry.notes
    ? (t.has(entryNotesKey) ? t(entryNotesKey) : entry.notes)
    : undefined;

  /** Returns localized label/hint/placeholder for a param, or falls back to the raw value. */
  function paramText(param: { key: string; label: string; hint?: string; placeholder?: string }) {
    const base = `entries.${entry.id}.params.${param.key}` as Parameters<typeof t>[0];
    const labelKey = `${base}.label` as Parameters<typeof t>[0];
    const hintKey = `${base}.hint` as Parameters<typeof t>[0];
    const placeholderKey = `${base}.placeholder` as Parameters<typeof t>[0];
    return {
      label: t.has(labelKey) ? t(labelKey) : param.label,
      hint: param.hint ? (t.has(hintKey) ? t(hintKey) : param.hint) : undefined,
      placeholder: param.placeholder ? (t.has(placeholderKey) ? t(placeholderKey) : param.placeholder) : undefined,
    };
  }

  // Reference-only card
  if (entry.isReferenceOnly) {
    return (
      <div className="flex flex-col gap-4">
        <div>
          <span className="yv-label">{localizedEntryLabel}</span>
          <p className="mt-1 text-sm text-muted">{localizedEntryDesc}</p>
        </div>
        <div className="yv-field">
          <label className="yv-subtle">{t('urlPatternLabel')}</label>
          <pre className="mt-1 overflow-x-auto rounded-xl bg-[rgba(18,18,18,0.04)] p-3 text-xs text-muted">
            {entry.urlTemplate}
          </pre>
        </div>
        {localizedEntryNotes && (
          <p className="rounded-xl bg-[rgba(18,18,18,0.03)] p-3 text-xs text-muted">
            {localizedEntryNotes}
          </p>
        )}
        <button
          type="button"
          className="yv-button-secondary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(entry.urlTemplate);
              setCopiedPattern(true);
              if (copyPatternTimerRef.current) clearTimeout(copyPatternTimerRef.current);
              copyPatternTimerRef.current = setTimeout(() => setCopiedPattern(false), 2000);
            } catch {
              // clipboard permission denied or unavailable — silently ignore
            }
          }}
        >
          {copiedPattern ? t('copiedPattern') : t('copyPattern')}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <span className="yv-label">{localizedEntryLabel}</span>
        <p className="mt-1 text-sm text-muted">{localizedEntryDesc}</p>
        {localizedEntryWarning && (
          <p className="rounded-xl bg-[rgba(18,18,18,0.06)] p-3 text-xs text-charcoal">
            {localizedEntryWarning}
          </p>
        )}
      </div>

      {showChannelSelector && (
        <div className="yv-field">
          <label className="yv-subtle">{t('channelLabel')}</label>
          <div className="flex gap-2">
            {CHANNELS.filter((c) => entry.channelVariants![c.value]).map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => setSelectedChannel(c.value)}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-all ${
                  selectedChannel === c.value
                    ? 'bg-ink text-off-white'
                    : 'bg-[rgba(18,18,18,0.05)] text-muted hover:bg-[rgba(18,18,18,0.1)]'
                }`}
              >
                {t(c.labelKey)}
              </button>
            ))}
          </div>
        </div>
      )}

      {hasUsfmParam && (
        <UsfmPassageBuilder
          idPrefix={`inv-${entry.id}`}
          versionsSorted={versionsSorted}
          versionId={versionId}
          onVersionChange={setVersionId}
          addVersion={addVersion}
          updateVersion={updateVersion}
          deleteVersion={deleteVersion}
          fetchVersionInfo={fetchVersionInfo}
          selBook={selBook}
          selChapter={selChapter}
          selFrom={selFrom}
          selTo={selTo}
          setSelBook={setSelBook}
          setSelChapter={setSelChapter}
          setSelFrom={setSelFrom}
          setSelTo={setSelTo}
          onReset={resetUsfm}
        />
      )}

      {nonUsfmRequired.map((param) => {
        const pt = paramText(param);
        return (
          <div key={param.key} className="yv-field">
            <label className="yv-subtle">
              {pt.label} <span className="text-charcoal">*</span>
            </label>
            <ParamInput
              param={param}
              value={paramValues[param.key] ?? ''}
              onChange={(v) => setParam(param.key, v)}
              selectPlaceholder={t('selectPlaceholder')}
              placeholder={pt.placeholder}
            />
            {pt.hint && <p className="mt-1 text-xs text-muted">{pt.hint}</p>}
          </div>
        );
      })}

      {nonUsfmOptional.length > 0 && (
        <details className="group">
          <summary className="cursor-pointer select-none text-sm font-semibold text-muted hover:text-charcoal">
            {t('optionalParams', { count: nonUsfmOptional.length })}
          </summary>
          <div className="mt-3 flex flex-col gap-3">
            {nonUsfmOptional.map((param) => {
              const pt = paramText(param);
              return (
                <div key={param.key} className="yv-field">
                  <label className="yv-subtle">{pt.label}</label>
                  <ParamInput
                    param={param}
                    value={paramValues[param.key] ?? ''}
                    onChange={(v) => setParam(param.key, v)}
                    selectPlaceholder={t('selectPlaceholder')}
                    placeholder={pt.placeholder}
                  />
                  {pt.hint && <p className="mt-1 text-xs text-muted">{pt.hint}</p>}
                </div>
              );
            })}
          </div>
        </details>
      )}

      {localizedEntryNotes && (
        <p className="rounded-xl bg-[rgba(18,18,18,0.03)] p-3 text-xs text-muted">
          {localizedEntryNotes}
        </p>
      )}

      <div className="yv-field">
        <label className="yv-subtle">{t('resolvedUrlLabel')}</label>
        <input readOnly className="yv-input font-mono text-xs" value={resolvedUrl} />
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          className="yv-button-secondary flex-1"
          onClick={handleCopy}
          disabled={!resolvedUrl}
        >
          {copied ? t('copiedUrl') : t('copyUrl')}
        </button>
        <button
          type="button"
          className="yv-button-primary flex-1"
          onClick={handleCreateBranchLink}
          disabled={creating || !resolvedUrl || urlHasUnfilledPlaceholders}
        >
          {creating ? t('creatingBranchLink') : t('createBranchLink')}
        </button>
      </div>

      {branchError && (
        <p className="text-sm text-charcoal">{branchError}</p>
      )}

      {branchUrl && (
        <div className="yv-field">
          <label className="yv-subtle">{t('branchLinkLabel')}</label>
          <input readOnly className="yv-input font-mono text-xs" value={branchUrl} />
        </div>
      )}

      {qrSvg && (
        <div className="flex flex-col items-center gap-3">
          <div
            ref={qrContainerRef}
            className="rounded-2xl border border-border bg-cream p-4"
            dangerouslySetInnerHTML={{ __html: qrSvg }}
          />
          <button
            type="button"
            className="yv-button-ghost text-xs"
            onClick={() => {
              if (qrContainerRef.current) {
                // downloadQrAsPng takes an HTMLElement directly, not a ref
                downloadQrAsPng(qrContainerRef.current, 'qr-code.png');
              }
            }}
          >
            {t('downloadQr')}
          </button>
        </div>
      )}
    </div>
  );
}
