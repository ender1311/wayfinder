'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { TutorialVideo } from '@/components/TutorialVideo';
import { useLocalePreference } from '@/hooks/use-locale-preference';
import { PageHero } from '@/components/PageHero';

// Tutorials migrated to localized HLS (voiceover + captions). Others still use
// the legacy single MP4 until the pipeline scales to them.
// All tutorials migrated to localized HLS (per-language voiceover + captions).
const HLS_TUTORIAL_SLUGS = new Set<string>([
  'deeplink-builder',
  'plan-collections',
  'prayer-builder',
  'audio-bible',
  'deeplink-inventory',
  'custom-qr',
]);

// Mobile phones are portrait-first; everything wider gets the landscape cut.
const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

type Orientation = 'landscape' | 'portrait';

const TUTORIAL_SLUGS = [
  'deeplink-builder',
  'plan-collections',
  'prayer-builder',
  'audio-bible',
  'deeplink-inventory',
  'custom-qr',
] as const;

const ORIENTATIONS: { value: Orientation; labelKey: 'landscape' | 'portrait' }[] = [
  { value: 'landscape', labelKey: 'landscape' },
  { value: 'portrait', labelKey: 'portrait' },
];

export default function TutorialsPageClient() {
  const t = useTranslations('tutorials');
  const locale = useLocale();
  const { captionsEnabled, setCaptionsEnabled } = useLocalePreference(locale);
  const [orientation, setOrientation] = useState<Orientation>('landscape');
  // Once the viewer flips the toggle, stop auto-following the device so their
  // choice sticks even if they rotate or resize across the breakpoint.
  const userChoseOrientation = useRef(false);

  // Default to the orientation that matches the device: portrait on phones,
  // landscape on larger screens. Runs after mount to avoid a hydration mismatch.
  useEffect(() => {
    const mql = window.matchMedia(MOBILE_MEDIA_QUERY);
    const applyDeviceDefault = () => {
      if (userChoseOrientation.current) return;
      setOrientation(mql.matches ? 'portrait' : 'landscape');
    };
    applyDeviceDefault();
    mql.addEventListener('change', applyDeviceDefault);
    return () => mql.removeEventListener('change', applyDeviceDefault);
  }, []);

  const chooseOrientation = (value: Orientation) => {
    // Re-selecting the active orientation is a no-op; only an actual change
    // counts as a manual override that stops the page following the device.
    if (value === orientation) return;
    userChoseOrientation.current = true;
    setOrientation(value);
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHero
        eyebrow={t('title')}
        title={t('heroTitle')}
        description={t('lead')}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {t('guideCount', { count: TUTORIAL_SLUGS.length })}
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-pressed={captionsEnabled}
            onClick={() => setCaptionsEnabled(!captionsEnabled)}
            className={`rounded-[var(--yv-radius-pill)] border px-4 py-1.5 text-sm font-semibold transition ${
              captionsEnabled
                ? 'border-charcoal bg-ink text-off-white'
                : 'border-border bg-cream text-muted hover:text-charcoal'
            }`}
          >
            {t('captions')}
          </button>
          <div
            role="group"
            aria-label={t('orientationLabel')}
            className="inline-flex items-center gap-1 rounded-[var(--yv-radius-pill)] border border-border bg-cream p-1"
          >
            {ORIENTATIONS.map((opt) => {
              const active = orientation === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => chooseOrientation(opt.value)}
                  className={`rounded-[var(--yv-radius-pill)] px-4 py-1.5 text-sm font-semibold transition ${
                    active
                      ? 'bg-ink text-off-white'
                      : 'text-muted hover:text-charcoal'
                  }`}
                >
                  {t(opt.labelKey)}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {TUTORIAL_SLUGS.map((slug) => {
          const rawSteps = t.raw(`items.${slug}.steps`);
          const steps = Array.isArray(rawSteps) ? (rawSteps as string[]) : [];
          return (
            <article
              key={slug}
              className="yv-panel flex flex-col gap-4 rounded-[var(--yv-radius-card)] p-4 sm:p-5"
            >
              <div
                className={`mx-auto w-full overflow-hidden rounded-[var(--yv-radius-standard)] border border-border bg-ink ${
                  orientation === 'portrait' ? 'max-w-[300px]' : ''
                }`}
              >
                {HLS_TUTORIAL_SLUGS.has(slug) ? (
                  <TutorialVideo
                    key={`${slug}-${orientation}-hls`}
                    src={`/tutorials/hls/${slug}/${orientation}/master.m3u8`}
                    poster={`/tutorials/${slug}-${orientation}.jpg`}
                    className={`h-full w-full ${
                      orientation === 'portrait' ? 'aspect-[9/16]' : 'aspect-video'
                    }`}
                  />
                ) : (
                  <video
                    key={`${slug}-${orientation}`}
                    className={`h-full w-full ${
                      orientation === 'portrait' ? 'aspect-[9/16]' : 'aspect-video'
                    }`}
                    controls
                    preload="metadata"
                    playsInline
                    poster={`/tutorials/${slug}-${orientation}.jpg`}
                  >
                    <source
                      src={`/tutorials/${slug}-${orientation}.mp4`}
                      type="video/mp4"
                    />
                    Your browser does not support embedded video.
                  </video>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <h2 className="yv-heading-md">{t(`items.${slug}.title`)}</h2>
                <p className="text-sm text-muted">{t(`items.${slug}.blurb`)}</p>
              </div>

              <ol className="flex flex-col gap-2">
                {steps.map((step, index) => (
                  <li key={step} className="flex items-start gap-3 text-sm text-charcoal">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">
                      {index + 1}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            </article>
          );
        })}
      </div>
    </div>
  );
}
