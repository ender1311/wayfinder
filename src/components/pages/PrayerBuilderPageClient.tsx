'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { useSaveUserLink } from '@/hooks/use-save-user-link';
import type { AuthUser } from '@/lib/auth-user';
import { BRANCH_ANALYTICS_URL, createBranchLink } from '@/lib/utils/branch';
import { buildPrayerDeeplink } from '@/lib/utils/prayer-deeplink';
import { extractPrayerText } from '@/lib/utils/html-parser';
import PrayerYamlImporter from '@/components/prayer/PrayerYamlImporter';
import { InfoTooltip } from '@/components/InfoTooltip';
import { PageHero } from '@/components/PageHero';

const TITLE_MAX_LENGTH = 50;
const BEACON_DEEPLINK_MAX_LENGTH = 255;

const languageOptions = [
  { code: 'en', label: 'English' }, { code: 'af', label: 'Afrikaans' },
  { code: 'de', label: 'German' }, { code: 'es', label: 'Spanish' },
  { code: 'fr', label: 'French' }, { code: 'id', label: 'Indonesian' },
  { code: 'it', label: 'Italian' }, { code: 'ja', label: 'Japanese' },
  { code: 'ko', label: 'Korean' }, { code: 'nl', label: 'Dutch' },
  { code: 'pl', label: 'Polish' }, { code: 'pt', label: 'Portuguese' },
  { code: 'ro', label: 'Romanian' }, { code: 'ru', label: 'Russian' },
  { code: 'th', label: 'Thai' }, { code: 'tl', label: 'Tagalog' },
  { code: 'uk', label: 'Ukrainian' }, { code: 'vi', label: 'Vietnamese' },
  { code: 'zh', label: 'Chinese' },
] as const;

// Map the active UI locale to a prayer content-language code. Locales without
// a supported prayer content language (e.g. Arabic) fall back to English, and
// their sample prayer is kept in English so the demo matches the field.
const PRAYER_LANG_BY_LOCALE: Record<string, string> = {
  en: 'en',
  es: 'es',
  fr: 'fr',
  'pt-BR': 'pt',
  de: 'de',
  af: 'af',
};

// The catalog stores the sample body as plain text with blank-line-separated
// paragraphs; wrap each in <p> for the rich-text editor.
function buildPrayerHtml(text: string): string {
  return text
    .split('\n\n')
    .map((paragraph) => `<p>${paragraph}</p>`)
    .join('');
}

const formControlClass = 'yv-input';
const sectionClass = 'yv-panel-accent yv-section-tight';
const toolbarButtonClass = 'yv-toolbar-button';

interface PrayerBuilderPageClientProps {
  user: AuthUser;
}

export default function PrayerBuilderPageClient({
  user,
}: PrayerBuilderPageClientProps) {
  const t = useTranslations('prayer');
  const locale = useLocale();
  const { mutateAsync: saveUserLink } = useSaveUserLink();

  // Defaults follow the active UI locale: the content language and the sample
  // prayer (title + body) are shown in the picked language.
  const defaultLanguage = PRAYER_LANG_BY_LOCALE[locale] ?? 'en';

  const [mode, setMode] = useState<'single' | 'multi'>('single');
  const [selectedLanguage, setSelectedLanguage] = useState(defaultLanguage);
  const [prayerTitle, setPrayerTitle] = useState(() => t('sampleTitle'));
  const [prayerBodyHtml, setPrayerBodyHtml] = useState(() =>
    buildPrayerHtml(t('sampleBody')),
  );
  const [utmMedium, setUtmMedium] = useState('push');
  const [utmSource, setUtmSource] = useState('Push');
  const [utmCampaign, setUtmCampaign] = useState('2025-04-good-friday');
  const [copiedDeeplink, setCopiedDeeplink] = useState(false);
  const [copiedBranch, setCopiedBranch] = useState(false);
  const [creatingBranch, setCreatingBranch] = useState(false);
  const [branchUrl, setBranchUrl] = useState('');
  const [branchForDeeplink, setBranchForDeeplink] = useState('');
  const [branchError, setBranchError] = useState('');

  const editorRef = useRef<HTMLDivElement>(null);
  const deeplinkCopyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const branchCopyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const prayerBodyPlain = useMemo(() => extractPrayerText(prayerBodyHtml), [prayerBodyHtml]);
  const titleLength = prayerTitle.length;
  const canGenerate = Boolean(prayerTitle.trim()) && Boolean(prayerBodyPlain.trim());
  const deeplink = useMemo(
    () =>
      buildPrayerDeeplink({
        title: prayerTitle,
        description: prayerBodyPlain,
        utmMedium,
        utmSource,
        utmCampaign,
      }),
    [prayerTitle, prayerBodyPlain, utmMedium, utmSource, utmCampaign]
  );
  const deeplinkLength = deeplink.length;
  const exceedsBeaconLimit = deeplinkLength > BEACON_DEEPLINK_MAX_LENGTH;
  const activeBranchUrl = branchForDeeplink === deeplink ? branchUrl : '';
  const branchUrlLength = activeBranchUrl.length;

  // Sync the contentEditable DOM from state whenever the single-prayer editor
  // (re)mounts — e.g. after toggling to the multi-language tab and back, which
  // unmounts the editor and would otherwise leave it blank. The innerHTML guard
  // skips the no-op write that follows every keystroke (onInput already set
  // state from this same node), so the caret is never disturbed mid-edit.
  useEffect(() => {
    const editor = editorRef.current;
    if (mode !== 'single' || !editor) return;
    if (editor.innerHTML === prayerBodyHtml) return;
    // This is user-authored content in an internal tool, not untrusted external data.
    // The contentEditable div needs HTML for rich text formatting (bold, italic, lists).
    const parser = new DOMParser();
    const doc = parser.parseFromString(prayerBodyHtml, 'text/html');
    editor.replaceChildren(...Array.from(doc.body.childNodes).map(n => n.cloneNode(true)));
  }, [mode, prayerBodyHtml]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (deeplinkCopyTimeoutRef.current) clearTimeout(deeplinkCopyTimeoutRef.current);
      if (branchCopyTimeoutRef.current) clearTimeout(branchCopyTimeoutRef.current);
    };
  }, []);

  const runEditorCommand = useCallback((command: string) => {
    if (!editorRef.current || typeof document === 'undefined') return;
    editorRef.current.focus();
    document.execCommand(command, false);
    setPrayerBodyHtml(editorRef.current.innerHTML);
  }, []);

  const resetToSample = useCallback(() => {
    const sampleHtml = buildPrayerHtml(t('sampleBody'));
    setSelectedLanguage(defaultLanguage);
    setPrayerTitle(t('sampleTitle'));
    setPrayerBodyHtml(sampleHtml);
    if (editorRef.current) {
      const parser = new DOMParser();
      const doc = parser.parseFromString(sampleHtml, 'text/html');
      editorRef.current.replaceChildren(...Array.from(doc.body.childNodes).map(n => n.cloneNode(true)));
    }
    setUtmMedium('push');
    setUtmSource('Push');
    setUtmCampaign('2025-04-good-friday');
    setCopiedDeeplink(false);
    setCopiedBranch(false);
    setBranchUrl('');
    setBranchForDeeplink('');
    setBranchError('');
  }, [defaultLanguage, t]);

  const copyDeeplink = useCallback(async () => {
    if (!canGenerate || !deeplink) return;
    try {
      await navigator.clipboard.writeText(deeplink);
      setCopiedDeeplink(true);
      if (deeplinkCopyTimeoutRef.current) clearTimeout(deeplinkCopyTimeoutRef.current);
      deeplinkCopyTimeoutRef.current = setTimeout(() => setCopiedDeeplink(false), 1500);
    } catch {
      // No-op for clipboard failures.
    }
  }, [canGenerate, deeplink]);

  const createBranchShortLink = useCallback(async () => {
    setCreatingBranch(true);
    setBranchError('');
    setBranchUrl('');
    setBranchForDeeplink('');
    setCopiedBranch(false);

    try {
      if (!user) throw new Error('You must be signed in to create Branch links');
      const result = await createBranchLink({
        fallbackUrl: deeplink,
        campaign: utmCampaign.trim() || `prayer-builder-${selectedLanguage}`,
        channel: utmSource.trim() || undefined,
        feature: utmMedium.trim() || undefined,
        tags: ['wayfinder-next', 'prayer-builder'],
        data: { builder: 'prayer', language: selectedLanguage },
      });

      setBranchUrl(result.url);
      setBranchForDeeplink(deeplink);

      if (user.uid) {
        await saveUserLink({
          branchUrl: result.url,
          branchLinkId: result.branchLinkId ?? null,
          fallbackUrl: deeplink,
          campaign: utmCampaign.trim() || `prayer-builder-${selectedLanguage}`,
          channel: utmSource.trim() || undefined,
          feature: utmMedium.trim() || undefined,
          tags: ['wayfinder-next', 'prayer-builder'],
          data: { builder: 'prayer', language: selectedLanguage },
          source: 'prayer-builder',
          title: prayerTitle || 'Prayer',
        });
      }
    } catch (err) {
      setBranchError(err instanceof Error ? err.message : String(err));
    } finally {
      setCreatingBranch(false);
    }
  }, [user, deeplink, utmCampaign, selectedLanguage, utmSource, utmMedium, prayerTitle, saveUserLink]);

  const copyBranchLink = useCallback(async () => {
    if (!activeBranchUrl) return;
    try {
      await navigator.clipboard.writeText(activeBranchUrl);
      setCopiedBranch(true);
      if (branchCopyTimeoutRef.current) clearTimeout(branchCopyTimeoutRef.current);
      branchCopyTimeoutRef.current = setTimeout(() => setCopiedBranch(false), 1500);
    } catch {
      // No-op for clipboard failures.
    }
  }, [activeBranchUrl]);

  const openExternalLink = useCallback((url: string) => {
    if (!url || typeof window === 'undefined') return;
    window.open(url, '_blank', 'noopener,noreferrer');
  }, []);

  return (
    <div className="yv-page-stack">
      <PageHero
        eyebrow={t('heroEyebrow')}
        title={t('heroTitle')}
        description={t('heroDescription')}
      />

      {/* Tab Bar */}
      <div className="flex gap-2">
        <button
          type="button"
          className={`yv-tab ${mode === 'single' ? 'yv-tab-active' : ''}`}
          onClick={() => setMode('single')}
        >
          <span className="inline-flex items-center gap-1.5">
            {t('tabSinglePrayer')} <InfoTooltip content={t('tabSinglePrayerTooltip')} />
          </span>
        </button>
        <button
          type="button"
          className={`yv-tab ${mode === 'multi' ? 'yv-tab-active' : ''}`}
          onClick={() => setMode('multi')}
        >
          {t('tabMultiLanguageImport')}
        </button>
      </div>

      {mode === 'multi' && (
        <PrayerYamlImporter
          utmMedium={utmMedium}
          utmSource={utmSource}
          utmCampaign={utmCampaign}
        />
      )}

      {mode === 'single' && (
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(350px,420px)]">
        <div className="space-y-4">
          <section className={sectionClass}>
            <div className="yv-section-header">
              <div>
                <p className="yv-eyebrow">{t('contentEyebrow')}</p>
                <h2 className="yv-heading-md mt-2">{t('contentHeading')}</h2>
              </div>
            </div>

            <div className="space-y-4">
              <div className="yv-field">
                <label htmlFor="language" className="yv-label">
                  {t('languageLabel')} <InfoTooltip content={t('languageTooltip')} />
                </label>
                <select
                  id="language"
                  className={`${formControlClass} yv-select`}
                  value={selectedLanguage}
                  onChange={(e) => setSelectedLanguage(e.target.value)}
                >
                  {languageOptions.map((option) => (
                    <option key={option.code} value={option.code}>
                      {option.label} ({option.code})
                    </option>
                  ))}
                </select>
                <p className="yv-subtle">
                  {t('languageHelper')}
                </p>
              </div>

              <div className="yv-field">
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="title" className="yv-label">
                    {t('titleLabel')} <InfoTooltip content={t('titleTooltip')} />
                  </label>
                  <span className="yv-subtle">
                    {titleLength}/{TITLE_MAX_LENGTH}
                  </span>
                </div>
                <input
                  id="title"
                  className={formControlClass}
                  value={prayerTitle}
                  onChange={(e) => setPrayerTitle(e.target.value)}
                  maxLength={TITLE_MAX_LENGTH}
                  placeholder={t('titlePlaceholder')}
                />
              </div>

              <div className="space-y-3">
                <p className="inline-flex items-center gap-1.5 yv-label">
                  {t('bodyLabel')} <InfoTooltip content={t('bodyTooltip')} />
                </p>
                <div className="yv-toolbar">
                  <button type="button" className={toolbarButtonClass} onClick={() => runEditorCommand('bold')}>
                    {t('toolbarBold')}
                  </button>
                  <button type="button" className={toolbarButtonClass} onClick={() => runEditorCommand('italic')}>
                    {t('toolbarItalic')}
                  </button>
                  <button
                    type="button"
                    className={toolbarButtonClass}
                    onClick={() => runEditorCommand('underline')}
                  >
                    {t('toolbarUnderline')}
                  </button>
                  <button
                    type="button"
                    className={toolbarButtonClass}
                    onClick={() => runEditorCommand('insertUnorderedList')}
                  >
                    {t('toolbarBullets')}
                  </button>
                  <button
                    type="button"
                    className={toolbarButtonClass}
                    onClick={() => runEditorCommand('insertOrderedList')}
                  >
                    {t('toolbarNumbers')}
                  </button>
                  <button
                    type="button"
                    className={toolbarButtonClass}
                    onClick={() => runEditorCommand('removeFormat')}
                  >
                    {t('toolbarClearFormat')}
                  </button>
                </div>
                <div
                  ref={editorRef}
                  className="yv-editor min-h-52 text-sm leading-7"
                  contentEditable
                  role="textbox"
                  tabIndex={0}
                  aria-label={t('bodyAriaLabel')}
                  onInput={(e) => setPrayerBodyHtml((e.target as HTMLDivElement).innerHTML)}
                />
                <p className="yv-subtle">
                  {t('bodyHelper')}
                </p>
              </div>
            </div>
          </section>

          <section className={sectionClass}>
            <div className="yv-section-header">
              <div>
                <p className="yv-eyebrow">{t('trackingEyebrow')}</p>
                <h2 className="yv-heading-md mt-2">{t('trackingHeading')}</h2>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="yv-field">
                <label htmlFor="utm_medium" className="yv-label">
                  {t('utmMediumLabel')} <InfoTooltip content={t('utmMediumTooltip')} />
                </label>
                <input
                  id="utm_medium"
                  className={formControlClass}
                  value={utmMedium}
                  onChange={(e) => setUtmMedium(e.target.value)}
                />
              </div>
              <div className="yv-field">
                <label htmlFor="utm_source" className="yv-label">
                  {t('utmSourceLabel')} <InfoTooltip content={t('utmSourceTooltip')} />
                </label>
                <input
                  id="utm_source"
                  className={formControlClass}
                  value={utmSource}
                  onChange={(e) => setUtmSource(e.target.value)}
                />
              </div>
            </div>

            <div className="mt-3 yv-field">
              <label htmlFor="utm_campaign" className="yv-label">
                {t('utmCampaignLabel')} <InfoTooltip content={t('utmCampaignTooltip')} />
              </label>
              <input
                id="utm_campaign"
                className={formControlClass}
                value={utmCampaign}
                onChange={(e) => setUtmCampaign(e.target.value)}
              />
            </div>
          </section>

          <section className={sectionClass}>
            <div className="mb-4 rounded-[var(--yv-radius-card)] border border-border bg-cream p-4">
              <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-charcoal">
                {t('deeplinkLengthLabel')} <strong>{deeplinkLength}</strong> {t('deeplinkLengthUnit')}
                <InfoTooltip content={t('deeplinkLengthTooltip')} />
              </p>
              {exceedsBeaconLimit ? (
                <p className="mt-1 text-xs font-medium text-[--color-amber-30]">
                  {t('beaconLimitExceeded')}
                </p>
              ) : (
                <p className="mt-1 text-xs font-medium text-[--color-green-40]">
                  {t('beaconLimitOk')}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="yv-button-brand"
                disabled={!canGenerate}
                onClick={copyDeeplink}
              >
                {copiedDeeplink ? t('copiedButton') : t('copyDeeplinkButton')}
              </button>
              <button
                type="button"
                onClick={() => openExternalLink(deeplink)}
                disabled={!canGenerate}
                className="yv-button-ghost"
              >
                {t('openDeeplinkButton')}
              </button>
              <button
                type="button"
                onClick={createBranchShortLink}
                disabled={!canGenerate || creatingBranch}
                className="yv-button-secondary"
              >
                {creatingBranch ? t('creatingBranchButton') : t('createBranchButton')}
              </button>
              <button type="button" onClick={resetToSample} className="yv-button-ghost">
                {t('resetSampleButton')}
              </button>
            </div>

            <div className="mt-3 space-y-2">
              <span className="yv-label">{t('encodedDeeplinkLabel')}</span>
              <textarea className="yv-textarea min-h-32 font-mono text-xs" value={deeplink} readOnly />
            </div>

            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 yv-label">
                  {t('branchShortLinkLabel')} <InfoTooltip content={t('branchShortLinkTooltip')} />
                </span>
                {activeBranchUrl && (
                  <span className="text-xs font-medium text-[--color-green-40]">
                    {t('branchRecommendedChip', { length: branchUrlLength })}
                  </span>
                )}
              </div>
              <textarea
                className="yv-textarea min-h-20 font-mono text-xs"
                value={activeBranchUrl || ''}
                readOnly
                placeholder={t('branchShortLinkPlaceholder')}
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="yv-button-ghost !px-3 !py-2 text-xs"
                  onClick={copyBranchLink}
                  disabled={!activeBranchUrl}
                >
                  {copiedBranch ? t('copiedButton') : t('copyBranchLinkButton')}
                </button>
                <button
                  type="button"
                  onClick={() => openExternalLink(activeBranchUrl)}
                  disabled={!activeBranchUrl}
                  className="yv-button-ghost !px-3 !py-2 text-xs"
                >
                  {t('openBranchLinkButton')}
                </button>
                <a
                  href={BRANCH_ANALYTICS_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-semibold text-charcoal"
                >
                  {t('viewBranchAnalytics')}
                </a>
              </div>
              {branchError && (
                <p className="text-xs font-medium text-[--color-orange-40]">{branchError}</p>
              )}
            </div>
          </section>
        </div>

        <div className="space-y-4">
          <section className={sectionClass}>
            <div className="yv-section-header">
              <div>
                <p className="yv-eyebrow">{t('previewEyebrow')}</p>
                <h2 className="yv-heading-md mt-2">{t('previewHeading')}</h2>
              </div>
            </div>

            <div className="rounded-[var(--yv-radius-container)] border border-border bg-[rgba(18,18,18,0.06)] p-2 shadow-none">
              <div className="overflow-hidden rounded-[var(--yv-radius-card)] border border-border bg-cream">
                <div className="border-b border-border bg-cream px-4 py-3">
                  <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3">
                    <span
                      className="text-2xl leading-none text-muted"
                      aria-hidden="true"
                    >
                      &times;
                    </span>
                    <h3 className="text-center text-lg font-semibold text-charcoal">{t('previewAddPrayer')}</h3>
                    <div className="rounded-full bg-[rgba(18,18,18,0.06)] px-3 py-1.5 text-sm font-semibold text-charcoal">
                      {t('previewSave')}
                    </div>
                  </div>
                </div>

                <div className="min-h-[560px] space-y-6 px-6 py-6 text-charcoal">
                  <div className="flex items-start justify-between gap-3">
                    <h4 className="text-4xl font-semibold leading-tight">{prayerTitle || t('previewTitlePlaceholder')}</h4>
                    <span className="text-sm text-muted">{TITLE_MAX_LENGTH}</span>
                  </div>

                  <div className="text-[20px] leading-[1.35]">
                    {prayerBodyPlain.trim() ? (
                      <p className="whitespace-pre-wrap">{prayerBodyPlain}</p>
                    ) : (
                      <p className="text-muted">{t('previewBodyPlaceholder')}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 border-t border-border px-6 py-4 text-sm text-muted">
                  <span aria-hidden="true">&#x1F512;</span>
                  <span>{t('previewPrivacyNotice')}</span>
                </div>
              </div>
            </div>
          </section>

          <section className={sectionClass}>
            <div className="yv-section-header">
              <div>
                <p className="yv-eyebrow">{t('referenceEyebrow')}</p>
                <h2 className="yv-heading-md mt-2">{t('referenceHeading')}</h2>
              </div>
            </div>

            <div className="space-y-2 rounded-[var(--yv-radius-card)] border border-border bg-cream p-4 text-sm">
              <p>
                <span className="font-semibold text-charcoal">{t('referenceLanguageLabel')}</span> {selectedLanguage}
              </p>
              <p>
                <span className="font-semibold text-charcoal">{t('referenceTitleLabel')}</span> {prayerTitle || '-'}
              </p>
              <p className="whitespace-pre-wrap break-words">
                <span className="font-semibold text-charcoal">{t('referenceBodyLabel')}</span> {prayerBodyPlain || '-'}
              </p>
            </div>
          </section>
        </div>
      </div>
      )}
    </div>
  );
}
