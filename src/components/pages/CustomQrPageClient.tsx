'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { generateQrSvg, downloadQrAsPng } from '@/lib/utils/qr';
import { BRANCH_ANALYTICS_URL } from '@/lib/utils/branch';
import { InfoTooltip } from '@/components/InfoTooltip';
import { PageHero } from '@/components/PageHero';

export default function CustomQrPageClient() {
  const t = useTranslations('qr');
  const [url, setUrl] = useState('');
  const [iosUrl, setIosUrl] = useState('');
  const [androidUrl, setAndroidUrl] = useState('');
  const [campaign, setCampaign] = useState('');
  const [channel, setChannel] = useState('');
  const [creating, setCreating] = useState(false);
  const [branchUrl, setBranchUrl] = useState<string | null>(null);
  const [branchError, setBranchError] = useState<string | null>(null);
  const [qrSvg, setQrSvg] = useState('');
  const [copied, setCopied] = useState(false);
  const qrContainerRef = useRef<HTMLDivElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!url) { setQrSvg(''); return; }
    let cancelled = false;
    generateQrSvg(url, 128).then((svg) => { if (!cancelled) setQrSvg(svg); });
    return () => { cancelled = true; };
  }, [url]);

  // Clear the copy-state reset timer on unmount to prevent state updates on an unmounted component
  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const generateLink = useCallback(async () => {
    setCreating(true);
    setBranchError(null);
    setBranchUrl(null);

    try {
      const requestBody: Record<string, unknown> = { url, campaign };
      if (channel.trim()) requestBody.channel = channel.trim();
      if (iosUrl.trim()) requestBody.iosUrl = iosUrl.trim();
      if (androidUrl.trim()) requestBody.androidUrl = androidUrl.trim();

      const response = await fetch('/api/branch/custom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      const result = (await response.json()) as {
        url?: string;
        message?: string;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(result.message || result.error || 'Failed to create Branch link.');
      }

      const newBranchUrl = result.url!;
      setBranchUrl(newBranchUrl);
      const svg = await generateQrSvg(newBranchUrl, 128);
      setQrSvg(svg);
      setCopied(false);
    } catch (err) {
      setBranchError(err instanceof Error ? err.message : String(err));
    } finally {
      setCreating(false);
    }
  }, [url, iosUrl, androidUrl, campaign, channel]);

  const copyBranch = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(branchUrl || '');
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1500);
    } catch {
      // No-op for clipboard failures
    }
  }, [branchUrl]);

  const downloadPng = useCallback(() => {
    if (!qrContainerRef.current) return;
    downloadQrAsPng(qrContainerRef.current, 'custom-qr.png');
  }, []);

  const missingUrl = !url.startsWith('https://');
  const missingCampaign = !campaign.trim();
  const isReady = !missingUrl && !missingCampaign;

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
                <p className="yv-eyebrow">{t('destinationEyebrow')}</p>
                <h2 className="yv-heading-md mt-2">{t('destinationHeading')}</h2>
              </div>
              <p className="max-w-md text-sm leading-6 text-muted">
                {t('destinationDescription')}
              </p>
            </div>

            <div className="space-y-4">
              <div className="yv-field">
                <label className="yv-label" htmlFor="main-url">
                  {t('mainUrlLabel')} <InfoTooltip content={t('mainUrlTooltip')} />
                </label>
                <input
                  id="main-url"
                  type="url"
                  className="yv-input"
                  placeholder="https://..."
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
                <p className="yv-subtle">
                  {t('mainUrlSubtle')}
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="yv-field">
                  <label className="yv-label" htmlFor="ios-url">
                    {t('iosUrlLabel')}{' '}
                    <span className="text-xs font-normal text-muted">{t('optional')}</span>{' '}
                    <InfoTooltip content={t('iosUrlTooltip')} />
                  </label>
                  <input
                    id="ios-url"
                    type="url"
                    className="yv-input"
                    placeholder="https://..."
                    value={iosUrl}
                    onChange={(e) => setIosUrl(e.target.value)}
                  />
                  <p className="yv-subtle">{t('iosUrlSubtle')}</p>
                </div>
                <div className="yv-field">
                  <label className="yv-label" htmlFor="android-url">
                    {t('androidUrlLabel')}{' '}
                    <span className="text-xs font-normal text-muted">{t('optional')}</span>{' '}
                    <InfoTooltip content={t('androidUrlTooltip')} />
                  </label>
                  <input
                    id="android-url"
                    type="url"
                    className="yv-input"
                    placeholder="https://..."
                    value={androidUrl}
                    onChange={(e) => setAndroidUrl(e.target.value)}
                  />
                  <p className="yv-subtle">{t('androidUrlSubtle')}</p>
                </div>
              </div>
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

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="yv-field sm:col-span-2">
                <label className="yv-label" htmlFor="campaign">
                  {t('campaignLabel')} <InfoTooltip content={t('campaignTooltip')} />
                </label>
                <input
                  id="campaign"
                  type="text"
                  className="yv-input"
                  placeholder={t('campaignPlaceholder')}
                  value={campaign}
                  onChange={(e) => setCampaign(e.target.value)}
                />
              </div>
              <div className="yv-field">
                <label className="yv-label" htmlFor="channel">
                  {t('channelLabel')}{' '}
                  <span className="text-xs font-normal text-muted">{t('optional')}</span>{' '}
                  <InfoTooltip content={t('channelTooltip')} />
                </label>
                <input
                  id="channel"
                  type="text"
                  className="yv-input"
                  placeholder={t('channelPlaceholder')}
                  value={channel}
                  onChange={(e) => setChannel(e.target.value)}
                />
              </div>
            </div>
          </section>
        </div>

        <aside className="space-y-6 xl:sticky xl:top-[108px] xl:self-start">
          <section className="yv-panel-accent yv-section">
            <div className="mb-5 flex items-start justify-between">
              <div>
                <p className="yv-eyebrow">{t('outputEyebrow')}</p>
                <h2 className="yv-heading-md mt-2 flex items-center gap-1.5">
                  {t('outputHeading')} <InfoTooltip content={t('outputTooltip')} />
                </h2>
              </div>
              <span className={`yv-chip mt-1 ${branchUrl ? 'border-[--color-green-30]/30 bg-[--color-green-10] text-[--color-green-30]' : ''}`}>
                {branchUrl ? t('chipBranchLink') : t('chipPreviewOnly')}
              </span>
            </div>

            <div className="space-y-4">
              <div className={`yv-result-card ${!branchUrl && qrSvg ? 'border-amber-200' : ''}`}>
                <div className="mb-4">
                  <span className="text-sm font-semibold text-charcoal">{t('qrCodeLabel')}</span>
                  {branchUrl ? (
                    <p className="mt-1 text-sm text-muted">
                      {t('qrDescriptionBranch')}
                    </p>
                  ) : (
                    <p className="mt-1 text-sm text-muted">
                      {t.rich('qrDescriptionPreview', {
                        strong: (chunks) => (
                          <strong className="font-semibold text-charcoal">{chunks}</strong>
                        ),
                      })}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-center rounded-[var(--yv-radius-card)] border border-dashed border-border bg-cream p-6">
                  {/* qrSvg is generated locally via the qrcode library — safe to render */}
                  <div
                    id="qr-container"
                    ref={qrContainerRef}
                    className="rounded-[var(--yv-radius-card)] border border-border bg-cream p-4"
                    dangerouslySetInnerHTML={{ __html: qrSvg }}
                  />
                </div>

                <div className="mt-4 flex justify-center">
                  <button
                    type="button"
                    className="yv-button-secondary w-full"
                    onClick={downloadPng}
                    disabled={!qrSvg}
                  >
                    {t('downloadPng')}
                  </button>
                </div>
              </div>

              <div className="yv-result-card yv-result-card-accent">
                <button
                  type="button"
                  className="yv-button-brand w-full"
                  disabled={creating || !isReady}
                  onClick={generateLink}
                >
                  {creating ? t('creatingButton') : t('generateBranchButton')}
                </button>

                {!isReady && !creating && (
                  <p className="mt-2 text-xs text-muted">
                    {missingUrl && missingCampaign
                      ? t('validationBothMissing')
                      : missingUrl
                      ? t('validationMissingUrl')
                      : t('validationMissingCampaign')}
                  </p>
                )}

                {branchUrl && (
                  <div
                    className="mt-4 rounded-[var(--yv-radius-card)] border border-border bg-cream p-4"
                    aria-live="polite"
                  >
                    <div className="flex flex-col items-start gap-3">
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          className="yv-button-secondary !px-3 !py-2 text-xs"
                          onClick={copyBranch}
                        >
                          {copied ? t('copiedButton') : t('copyButton')}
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
                        <a
                          className="break-all text-sm font-semibold text-charcoal underline"
                          href={branchUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {branchUrl}
                        </a>
                      </div>
                    </div>
                  </div>
                )}

                {branchError && (
                  <p className="mt-3 text-sm font-medium text-[--color-orange-40]">{branchError}</p>
                )}

                <div className="mt-4 text-sm">
                  <a
                    className="font-semibold text-charcoal"
                    href={BRANCH_ANALYTICS_URL}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {t('viewAnalytics')}
                  </a>
                </div>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
