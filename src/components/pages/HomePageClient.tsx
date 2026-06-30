'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { useSaveUserLink } from '@/hooks/use-save-user-link';
import { useUserVersions } from '@/hooks/use-user-versions';
import { useUsfmBuilder } from '@/hooks/use-usfm-builder';
import type { AuthUser } from '@/lib/auth-user';
import { generateQrSvg, downloadQrAsPng, DEFAULT_QR_SIZE } from '@/lib/utils/qr';
import { createLatestRequestGuard } from '@/lib/utils/latest-request';
import { createBranchLink, canCreateBranchLink, BRANCH_ANALYTICS_URL } from '@/lib/utils/branch';
import {
  toTitleCaseFromKey,
  placeholderHint,
  extractPlaceholders,
  buildResolvedUrl,
  appendQuery,
} from '@/lib/utils/url-builder';
import UsfmPassageBuilder from '@/components/UsfmPassageBuilder';
import { InfoTooltip } from '@/components/InfoTooltip';
import { PageHero } from '@/components/PageHero';
import type { Version } from '@/types/version';
import {
  TEMPLATES,
  PARTNER_PAGE_BASE_URL,
  PARTNER_PAGES,
  PARTNER_GUIDES,
  BIBLE_READING_TEMPLATE,
  AUDIO_BIBLE_TEMPLATE,
} from '@/lib/data/home-page-data';

const formControlClass =
  'yv-input';
const subtleTextClass = 'yv-subtle';
const secondaryButtonClass = 'yv-button-secondary';
const brandButtonClass = 'yv-button-brand';

interface HomePageClientProps {
  user: AuthUser;
  initialVersions: Version[];
}

export default function HomePageClient({
  user,
  initialVersions,
}: HomePageClientProps) {
  const t = useTranslations('home');
  const { mutateAsync: saveUserLink } = useSaveUserLink();
  const {
    versions,
    addVersion,
    updateVersion,
    deleteVersion,
    fetchVersionInfo,
  } = useUserVersions(initialVersions);

  const [template, setTemplate] = useState<string>(TEMPLATES[0].template);
  const [values, setValues] = useState<Record<string, string>>({ version_id: '' });
  const [utm, setUtm] = useState<Record<string, string>>({});
  const [showUtms, setShowUtms] = useState(false);
  const [creating, setCreating] = useState(false);
  const [branchUrl, setBranchUrl] = useState<string | null>(null);
  const [branchError, setBranchError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [qrSvg, setQrSvg] = useState('');
  const [selectedPartnerGuide, setSelectedPartnerGuide] = useState('');
  const [selectedPartnerPageId, setSelectedPartnerPageId] = useState('');
  const [audioBibleChannel, setAudioBibleChannel] = useState<'push' | 'in-app' | 'email'>('push');

  const {
    selBook, selChapter, selFrom, selTo, liveUsfm,
    setSelBook, setSelChapter, setSelFrom, setSelTo,
    reset: resetUsfm,
  } = useUsfmBuilder();

  const qrContainerRef = useRef<HTMLDivElement>(null);
  const copyResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const branchRequestGuard = useRef(createLatestRequestGuard());

  useEffect(() => {
    return () => {
      if (copyResetTimerRef.current) clearTimeout(copyResetTimerRef.current);
    };
  }, []);

  const versionsSorted = useMemo(
    () => [...versions].sort((a, b) => a.name.localeCompare(b.name)),
    [versions]
  );

  const isPartnerPageSelected = template === '__PARTNER_PAGE__';
  const isPartnerGuidesSelected = template === '__PARTNER_GUIDES__';

  useEffect(() => {
    if (!isPartnerPageSelected) setSelectedPartnerPageId('');
  }, [isPartnerPageSelected]);

  useEffect(() => {
    if (!isPartnerGuidesSelected) setSelectedPartnerGuide('');
  }, [isPartnerGuidesSelected]);

  useEffect(() => {
    if (template !== AUDIO_BIBLE_TEMPLATE) setAudioBibleChannel('push');
  }, [template]);

  const effectiveTemplate = useMemo(() => {
    if (isPartnerGuidesSelected) return selectedPartnerGuide;
    if (isPartnerPageSelected) {
      return selectedPartnerPageId ? `${PARTNER_PAGE_BASE_URL}/${selectedPartnerPageId}` : '';
    }
    return template;
  }, [isPartnerGuidesSelected, isPartnerPageSelected, selectedPartnerGuide, selectedPartnerPageId, template]);

  const placeholders = useMemo(
    () => extractPlaceholders(effectiveTemplate || ''),
    [effectiveTemplate],
  );

  const resolvedValues = useMemo(() => {
    if (
      effectiveTemplate !== BIBLE_READING_TEMPLATE &&
      effectiveTemplate !== AUDIO_BIBLE_TEMPLATE
    ) {
      return values;
    }

    return {
      ...values,
      usfm: liveUsfm,
    };
  }, [effectiveTemplate, liveUsfm, values]);

  const primaryUrl = useMemo(() => {
    const url = buildResolvedUrl({
      template: effectiveTemplate || '',
      values: resolvedValues,
      utm,
      includeUtm: showUtms,
    });
    if (effectiveTemplate === AUDIO_BIBLE_TEMPLATE && audioBibleChannel === 'email' && url) {
      return appendQuery(url, { suppress_branch_meta: 'true' });
    }
    return url;
  }, [effectiveTemplate, resolvedValues, showUtms, utm, audioBibleChannel]);

  // Set default version when versions are loaded
  useEffect(() => {
    if (versionsSorted.length > 0 && !values.version_id) {
      setValues((prev) => ({ ...prev, version_id: versionsSorted[0].id }));
    }
  }, [versionsSorted, values.version_id]);

  // Update QR code when primaryUrl changes. Guard against out-of-order
  // resolutions: a slower render for an earlier URL must not overwrite the QR
  // for the current one.
  useEffect(() => {
    if (!primaryUrl) return;
    let cancelled = false;
    generateQrSvg(primaryUrl, DEFAULT_QR_SIZE).then((svg) => {
      if (!cancelled) setQrSvg(svg);
    });
    return () => {
      cancelled = true;
    };
  }, [primaryUrl]);

  const createBranch = useCallback(async () => {
    const isCurrent = branchRequestGuard.current.start();
    setCreating(true);
    setBranchError(null);
    setBranchUrl(null);

    try {
      if (!user) throw new Error('You must be signed in to create Branch links');
      const result = await createBranchLink({
        fallbackUrl: primaryUrl,
        campaign: utm.utm_campaign || '',
        channel: utm.utm_source || undefined,
        feature: utm.utm_medium || undefined,
        tags: ['wayfinder-next', 'api'],
        data: { template: effectiveTemplate },
      });
      if (!isCurrent()) return;

      setBranchUrl(result.url);
      const svg = await generateQrSvg(result.url, DEFAULT_QR_SIZE);
      if (!isCurrent()) return;
      setQrSvg(svg);
      setCopied(false);

      if (user.uid) {
        await saveUserLink({
          branchUrl: result.url,
          branchLinkId: result.branchLinkId ?? null,
          fallbackUrl: primaryUrl,
          campaign: utm.utm_campaign || '',
          channel: utm.utm_source || undefined,
          feature: utm.utm_medium || undefined,
          tags: ['wayfinder-next', 'api'],
          data: { template: effectiveTemplate },
          source: 'home',
          title: utm.utm_campaign || primaryUrl.slice(0, 60),
        });
      }
    } catch (err) {
      if (isCurrent()) setBranchError(err instanceof Error ? err.message : String(err));
    } finally {
      if (isCurrent()) setCreating(false);
    }
  }, [user, primaryUrl, utm, effectiveTemplate, saveUserLink]);

  const copyBranch = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(branchUrl || '');
      setCopied(true);
      if (copyResetTimerRef.current) clearTimeout(copyResetTimerRef.current);
      copyResetTimerRef.current = setTimeout(() => setCopied(false), 1500);
    } catch {
      // No-op for clipboard failures.
    }
  }, [branchUrl]);

  const downloadPng = useCallback(() => {
    if (!qrContainerRef.current) return;
    downloadQrAsPng(qrContainerRef.current, 'qr-code.png');
  }, []);

  return (
    <div className="yv-page-stack">
      <PageHero
        eyebrow={t('heroEyebrow')}
        title={t('heroTitle')}
        description={t('heroDescription')}
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_380px]">
        <div className="space-y-6">
          <section className="yv-panel-accent yv-section">
            <div className="yv-section-header">
              <div>
                <p className="yv-eyebrow">{t('campaignSetupEyebrow')}</p>
                <h2 className="yv-heading-md mt-2">{t('campaignSetupHeading')}</h2>
              </div>
              <p className="max-w-md text-sm leading-6 text-muted">
                {t('campaignSetupDescription')}
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <div className="yv-field md:col-span-2">
                <label className="yv-label" htmlFor="utm_campaign">
                  {t('campaignNameLabel')} <InfoTooltip content={t('campaignNameTooltip')} />
                </label>
            <input
              id="utm_campaign"
              className={formControlClass}
              placeholder={t('campaignNamePlaceholder')}
              value={utm.utm_campaign || ''}
              onChange={(e) => setUtm((prev) => ({ ...prev, utm_campaign: e.target.value }))}
              required
            />
                <p className={subtleTextClass}>
                  {t('campaignNameHelper')}
                </p>
              </div>

              <div className="yv-field md:col-span-2">
                <label className="yv-label" htmlFor="template">
                  {t('templateLabel')} <InfoTooltip content={t('templateTooltip')} />
                </label>
            <select
              id="template"
                className={`${formControlClass} yv-select`}
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
            >
              {TEMPLATES.map((tmpl) => (
                <option key={tmpl.template} value={tmpl.template}>
                  {t(`templates.${tmpl.id}.label`)} - {t(`templates.${tmpl.id}.description`)}
                </option>
              ))}
                </select>
              </div>

          {isPartnerGuidesSelected && (
                <div className="yv-field md:col-span-2">
                  <label className="yv-label" htmlFor="partner-guide">
                {t('partnerGuideLabel')}
              </label>
              <select
                id="partner-guide"
                    className={`${formControlClass} yv-select`}
                value={selectedPartnerGuide}
                onChange={(e) => setSelectedPartnerGuide(e.target.value)}
              >
                <option value="">{t('partnerGuideSelectDefault')}</option>
                {PARTNER_GUIDES.map((pg) => (
                  <option key={pg.template} value={pg.template}>
                    {t(`partnerGuides.${pg.id}.label`)} - {t(`partnerGuides.${pg.id}.description`)}
                  </option>
                ))}
                  </select>
                </div>
          )}

          {isPartnerPageSelected && (
                <div className="yv-field md:col-span-2">
                  <label className="yv-label" htmlFor="partner-page">
                {t('partnerLabel')}
              </label>
              <select
                id="partner-page"
                    className={`${formControlClass} yv-select`}
                value={selectedPartnerPageId}
                onChange={(e) => setSelectedPartnerPageId(e.target.value)}
              >
                <option value="">{t('partnerSelectDefault')}</option>
                {PARTNER_PAGES.map((partner) => (
                  <option key={partner.partnerId} value={partner.partnerId}>
                    {t(`partnerPages.${partner.partnerId}.label`)}
                  </option>
                ))}
                  </select>
                </div>
          )}

          {placeholders.length > 0 && (
                <div className="grid grid-cols-1 gap-4 md:col-span-2">
              {placeholders.map((p) => (
                <div key={p.key}>
                  {!(
                    p.key === 'version_id' &&
                    (effectiveTemplate === BIBLE_READING_TEMPLATE || effectiveTemplate === AUDIO_BIBLE_TEMPLATE)
                  ) &&
                  !(
                    p.key === 'usfm' &&
                    (effectiveTemplate === BIBLE_READING_TEMPLATE || effectiveTemplate === AUDIO_BIBLE_TEMPLATE)
                  ) && (
                        <div className="yv-field">
                          <label className="yv-label" htmlFor={p.key}>
                        {effectiveTemplate === 'https://www.bible.com/reading-plans/{PLAN_ID}' &&
                        p.key === 'plan_id'
                          ? t('planIdOrUrl')
                          : toTitleCaseFromKey(p.key)}
                      </label>
                      <input
                        className={formControlClass}
                        id={p.key}
                        name={p.key}
                        placeholder={placeholderHint(p.key)}
                        value={values[p.key] || ''}
                        onChange={(e) =>
                          setValues((prev) => ({ ...prev, [p.key]: e.target.value }))
                        }
                      />
                        </div>
                  )}
                </div>
              ))}

              {effectiveTemplate === BIBLE_READING_TEMPLATE && (
                <div className="space-y-3 sm:col-span-2">
                  <UsfmPassageBuilder
                    idPrefix="bible-reading"
                    versionsSorted={versionsSorted}
                    versionId={values.version_id || ''}
                    onVersionChange={(id) => setValues((prev) => ({ ...prev, version_id: id }))}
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
                </div>
              )}

              {effectiveTemplate === AUDIO_BIBLE_TEMPLATE && (
                <div className="space-y-3 sm:col-span-2">
                  <div className="yv-field">
                    <label className="yv-label" htmlFor="audio-channel">{t('deliveryChannelLabel')}</label>
                    <select
                      id="audio-channel"
                      className={`${formControlClass} yv-select`}
                      value={audioBibleChannel}
                      onChange={(e) => setAudioBibleChannel(e.target.value as 'push' | 'in-app' | 'email')}
                    >
                      <option value="push">{t('deliveryChannelPush')}</option>
                      <option value="in-app">{t('deliveryChannelInApp')}</option>
                      <option value="email">{t('deliveryChannelEmail')}</option>
                    </select>
                    <p className="mt-1 text-sm text-muted">
                      {t.rich('deliveryChannelEmailHelper', {
                        code: (chunks) => (
                          <code className="rounded bg-[rgba(18,18,18,0.06)] px-1 py-0.5 text-xs">{chunks}</code>
                        ),
                      })}
                    </p>
                  </div>
                  <UsfmPassageBuilder
                    idPrefix="audio-bible"
                    versionsSorted={versionsSorted}
                    versionId={values.version_id || ''}
                    onVersionChange={(id) => setValues((prev) => ({ ...prev, version_id: id }))}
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
                </div>
              )}
            </div>
          )}
            </div>
          </section>

          <section className="yv-panel-accent yv-section">
            <div className="yv-section-header">
              <div>
                <p className="yv-eyebrow">{t('attributionEyebrow')}</p>
                <h2 className="yv-heading-md mt-2">{t('attributionHeading')}</h2>
              </div>
              <p className="max-w-md text-sm leading-6 text-muted">
                {t('attributionDescription')}
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-3 rounded-[var(--yv-radius-card)] border border-border bg-cream px-4 py-4">
              <input
                id="toggle_utms"
                type="checkbox"
                  className="size-4 accent-[var(--yv-brand)]"
                checked={showUtms}
                onChange={(e) => setShowUtms(e.target.checked)}
              />
                <label className="select-none text-sm font-medium text-charcoal" htmlFor="toggle_utms">
                {t('addUtmLabel')}
                  <span className="text-xs text-muted"> {t('addUtmOptional')}</span>
              </label>
            </div>
            {showUtms && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="yv-field">
                  <label className={subtleTextClass} htmlFor="utm_source">
                    {t('utmSourceLabel')} <InfoTooltip content={t('utmSourceTooltip')} />
                  </label>
                  <input
                    id="utm_source"
                    className={formControlClass}
                    placeholder={t('utmSourcePlaceholder')}
                    value={utm.utm_source || ''}
                    onChange={(e) => setUtm((prev) => ({ ...prev, utm_source: e.target.value }))}
                  />
                </div>
                  <div className="yv-field">
                  <label className={subtleTextClass} htmlFor="utm_medium">
                    {t('utmMediumLabel')} <InfoTooltip content={t('utmMediumTooltip')} />
                  </label>
                  <input
                    id="utm_medium"
                    className={formControlClass}
                    placeholder={t('utmMediumPlaceholder')}
                    value={utm.utm_medium || ''}
                    onChange={(e) => setUtm((prev) => ({ ...prev, utm_medium: e.target.value }))}
                  />
                </div>
              </div>
            )}
          </div>
          </section>
        </div>

        <aside className="space-y-6 xl:sticky xl:top-[108px] xl:self-start">
          <section className="yv-panel-accent yv-section">
            <div className="mb-5 flex items-start justify-between">
              <div>
                <p className="yv-eyebrow">{t('deliveryEyebrow')}</p>
                <h2 className="yv-heading-md mt-2 flex items-center gap-1.5">
                  {t('deliveryHeading')} <InfoTooltip content={t('deliveryTooltip')} />
                </h2>
              </div>
              <span className="yv-chip mt-1 bg-[var(--yv-brand-tint)]! text-[var(--yv-brand)]! font-semibold">{t('livePreviewChip')}</span>
            </div>

            <div className="space-y-4">
              <div className="yv-result-card">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-charcoal">
                    {t('primaryLinkLabel')} <InfoTooltip content={t('primaryLinkTooltip')} />
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="yv-button-ghost !px-3 !py-2 text-xs"
                      onClick={() => {
                        if (!primaryUrl) return;
                        navigator.clipboard.writeText(primaryUrl).catch(() => undefined);
                      }}
                    >
                      {t('copyButton')}
                    </button>
                    <a
                      className="yv-button-ghost !px-3 !py-2 text-xs"
                      href={primaryUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {t('openButton')}
                    </a>
                  </div>
                </div>
                <div className="yv-code break-all rounded-[var(--yv-radius-card)] p-4 text-xs leading-6">
                  {primaryUrl || t('primaryLinkEmptyState')}
                </div>
              </div>

              <div className="yv-result-card">
                <div className="mb-4">
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-charcoal">
                    {t('qrCodeLabel')} <InfoTooltip content={t('qrCodeTooltip')} />
                  </span>
                  <p className="mt-1 text-sm text-muted">
                    {t('qrCodeHelper')}
                  </p>
                </div>

                <div className="flex items-center justify-center rounded-[var(--yv-radius-card)] border border-dashed border-border bg-cream p-6">
                  {/* qrSvg is generated internally by generateQrSvg — safe to render */}
                  <div
                    id="qr-container"
                    ref={qrContainerRef}
                    className="rounded-[var(--yv-radius-card)] border border-border bg-cream p-4"
                    dangerouslySetInnerHTML={{ __html: qrSvg }}
                  />
                </div>

                <div className="mt-4 flex justify-center">
                  <button type="button" className={`${secondaryButtonClass} w-full`} onClick={downloadPng}>
                    {t('downloadPngButton')}
                  </button>
                </div>
              </div>

              <div className="yv-result-card border-[rgba(255,61,77,0.25)]! bg-[var(--yv-brand-tint)]!">

                <button
                  className={`${brandButtonClass} w-full`}
                  disabled={creating || !canCreateBranchLink({ fallbackUrl: primaryUrl, campaign: utm.utm_campaign || '' })}
                  onClick={createBranch}
                >
                  {creating ? t('creatingBranchButton') : t('createBranchButton')}
                </button>

                {branchUrl && (
                  <div
                    id="branch-result"
                    className="mt-4 rounded-[var(--yv-radius-card)] border border-border bg-cream p-4"
                    aria-live="polite"
                  >
                    <div className="flex flex-col items-start justify-between gap-3">
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          className="yv-button-secondary !px-3 !py-2 text-xs"
                          onClick={copyBranch}
                        >
                          {t('copyButton')}
                        </button>
                        <a
                          className="yv-button-primary !px-3 !py-2 text-xs"
                          href={branchUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {t('openButton')}
                        </a>
                      </div>
                      <div className="min-w-0">
                        <span className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                          {t('branchUrlLabel')}
                        </span>
                        <a className="break-all text-sm font-semibold text-charcoal underline" href={branchUrl} target="_blank" rel="noreferrer">
                          {branchUrl}
                        </a>
                      </div>
                    </div>
                    {copied && (
                      <p className="mt-2 text-xs font-medium text-[--color-green-40]">{t('copiedToClipboard')}</p>
                    )}
                  </div>
                )}
                {branchError && (
                  <p className="mt-3 text-sm font-medium text-[--color-orange-40]">{branchError}</p>
                )}
                <div className="mt-4 text-sm">
                  <a className="font-semibold text-[var(--yv-brand)] hover:text-[var(--yv-brand-hover)]" href={BRANCH_ANALYTICS_URL} target="_blank" rel="noreferrer">
                    {t('viewAnalytics')} &rarr;
                  </a>
                </div>
              </div>
            </div>
          </section>

          <section className="yv-panel-accent yv-section-tight">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
              {t('proverbsReference')}
            </p>
            <p className="mt-2 text-sm leading-6 text-muted">
              {t('proverbsMission')}
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
