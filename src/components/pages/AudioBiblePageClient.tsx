'use client';

import { useState, useMemo, useCallback, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { BIBLE_BOOKS } from '@/lib/data/bible-books';
import {
  AUDIO_BIBLE_VERSIONS,
  TOP_LANGUAGES,
  CORE_LANGUAGES,
  ALL_LANGUAGE_CODES,
} from '@/lib/data/audio-bible-versions';
import { buildAudioUrl, buildBrazeLiquid } from '@/lib/utils/audio-bible-liquid';
import { useLanguageName } from '@/hooks/use-language-name';
import { InfoTooltip } from '@/components/InfoTooltip';
import { Toggle } from '@/components/Toggle';
import { PageHero } from '@/components/PageHero';

type OutputTab = 'urls' | 'liquid';

const OT_BOOKS = BIBLE_BOOKS.filter((b) => b.testament === 'OT');
const NT_BOOKS = BIBLE_BOOKS.filter((b) => b.testament === 'NT');

// Sort a copy once at module load — `ALL_LANGUAGE_CODES.sort()` would mutate the
// shared imported array (it's also used as initial state and elsewhere).
const SORTED_LANGUAGE_CODES = [...ALL_LANGUAGE_CODES].sort((a, b) => a.localeCompare(b));

export default function AudioBiblePageClient() {
  const t = useTranslations('audio');
  const tBook = useTranslations('books');
  const resolveName = useLanguageName();

  // Passage
  const [bookUsfm, setBookUsfm] = useState('LUK');
  const [chapter, setChapter] = useState('24');
  const [verse, setVerse] = useState('1');
  const [audio, setAudio] = useState(true);

  // UTM
  const [utmCampaign, setUtmCampaign] = useState('');
  const [utmSource, setUtmSource] = useState('ContentCard');
  const [utmMedium, setUtmMedium] = useState('contentCard');

  // Language selection
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>(CORE_LANGUAGES);
  const [langSelectorOpen, setLangSelectorOpen] = useState(true);

  // Output
  const [outputTab, setOutputTab] = useState<OutputTab>('liquid');
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [copiedLiquid, setCopiedLiquid] = useState(false);
  const copyUrlTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyLiquidTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const params = useMemo(
    () => ({ bookUsfm, chapter, verse, audio, utmCampaign, utmSource, utmMedium }),
    [bookUsfm, chapter, verse, audio, utmCampaign, utmSource, utmMedium]
  );

  const isReady = bookUsfm && chapter.trim();

  const sortedSelectedLanguages = useMemo(
    () => [...selectedLanguages].sort((a, b) => a.localeCompare(b)),
    [selectedLanguages]
  );

  const generatedUrls = useMemo(() => {
    if (!isReady) return [];
    return sortedSelectedLanguages
      .map((lang) => {
        const versionId = AUDIO_BIBLE_VERSIONS[lang];
        if (!versionId) return null;
        return { lang, versionId, url: buildAudioUrl(versionId, params) };
      })
      .filter(Boolean) as { lang: string; versionId: number; url: string }[];
  }, [isReady, sortedSelectedLanguages, params]);

  const brazeOutput = useMemo(() => {
    if (!isReady || selectedLanguages.length === 0) return '';
    return buildBrazeLiquid(selectedLanguages, params);
  }, [isReady, selectedLanguages, params]);

  const toggleLanguage = useCallback((lang: string) => {
    setSelectedLanguages((prev) =>
      prev.includes(lang) ? prev.filter((l) => l !== lang) : [...prev, lang]
    );
  }, []);

  function copyUrl(url: string) {
    void navigator.clipboard.writeText(url).then(() => {
      setCopiedUrl(url);
      if (copyUrlTimerRef.current) clearTimeout(copyUrlTimerRef.current);
      copyUrlTimerRef.current = setTimeout(() => setCopiedUrl(null), 2000);
    });
  }

  function copyLiquid() {
    void navigator.clipboard.writeText(brazeOutput).then(() => {
      setCopiedLiquid(true);
      if (copyLiquidTimerRef.current) clearTimeout(copyLiquidTimerRef.current);
      copyLiquidTimerRef.current = setTimeout(() => setCopiedLiquid(false), 2000);
    });
  }

  return (
    <div className="yv-page-stack">
      <PageHero
        eyebrow={t('eyebrow')}
        title={t('heading')}
        description={t('description')}
      />

      {/* Passage + UTM */}
      <section className="yv-panel-accent yv-section relative z-10">
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Passage */}
          <div className="space-y-4">
            <p className="text-sm font-semibold text-charcoal">{t('passageSectionLabel')}</p>

            <div className="yv-field">
              <label className="yv-label" htmlFor="book-select">
                {t('bookLabel')}
              </label>
              <select
                id="book-select"
                className="yv-select"
                value={bookUsfm}
                onChange={(e) => setBookUsfm(e.target.value)}
              >
                <optgroup label={t('oldTestamentGroup')}>
                  {OT_BOOKS.map((b) => (
                    <option key={b.usfm} value={b.usfm}>
                      {tBook(b.usfm)} ({b.usfm})
                    </option>
                  ))}
                </optgroup>
                <optgroup label={t('newTestamentGroup')}>
                  {NT_BOOKS.map((b) => (
                    <option key={b.usfm} value={b.usfm}>
                      {tBook(b.usfm)} ({b.usfm})
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="yv-field">
                <label className="yv-label" htmlFor="chapter-input">
                  {t('chapterLabel')}
                </label>
                <input
                  id="chapter-input"
                  type="number"
                  min="1"
                  className="yv-input"
                  placeholder={t('chapterPlaceholder')}
                  value={chapter}
                  onChange={(e) => setChapter(e.target.value)}
                />
              </div>
              <div className="yv-field">
                <label className="yv-label" htmlFor="verse-input">
                  {t('verseLabel')}
                </label>
                <input
                  id="verse-input"
                  type="text"
                  className="yv-input"
                  placeholder={t('versePlaceholder')}
                  value={verse}
                  onChange={(e) => setVerse(e.target.value)}
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Toggle
                checked={audio}
                onChange={() => setAudio((v) => !v)}
                label={t('audioToggleLabel')}
              />
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-muted">
                {t('audioToggleLabel')} <code className="font-mono text-xs text-charcoal">audio=true</code>
                <InfoTooltip content={t('audioTooltip')} />
              </span>
            </div>
          </div>

          {/* UTM */}
          <div className="space-y-4">
            <p className="text-sm font-semibold text-charcoal">{t('utmSectionLabel')}</p>

            <div className="yv-field">
              <label className="yv-label" htmlFor="utm-campaign">
                {t('utmCampaignLabel')} <InfoTooltip content={t('utmCampaignTooltip')} />
              </label>
              <input
                id="utm-campaign"
                type="text"
                className="yv-input"
                placeholder={t('utmCampaignPlaceholder')}
                value={utmCampaign}
                onChange={(e) => setUtmCampaign(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="yv-field">
                <label className="yv-label" htmlFor="utm-source">
                  {t('utmSourceLabel')} <InfoTooltip content={t('utmSourceTooltip')} />
                </label>
                <input
                  id="utm-source"
                  type="text"
                  className="yv-input"
                  placeholder={t('utmSourcePlaceholder')}
                  value={utmSource}
                  onChange={(e) => setUtmSource(e.target.value)}
                />
              </div>
              <div className="yv-field">
                <label className="yv-label" htmlFor="utm-medium">
                  {t('utmMediumLabel')} <InfoTooltip content={t('utmMediumTooltip')} />
                </label>
                <input
                  id="utm-medium"
                  type="text"
                  className="yv-input"
                  placeholder={t('utmMediumPlaceholder')}
                  value={utmMedium}
                  onChange={(e) => setUtmMedium(e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Language selector */}
      <section className="yv-panel-accent yv-section-tight">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            className="flex items-center gap-2 text-start"
            onClick={() => setLangSelectorOpen((o) => !o)}
            aria-expanded={langSelectorOpen}
          >
            <svg
              className={`size-4 text-muted transition-transform duration-200 ${langSelectorOpen ? 'rotate-0' : '-rotate-90'}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
            </svg>
            <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-charcoal">
              {t('languagesLabel')}{' '}
              <span className="ms-1 text-xs font-normal text-muted">
                {t('languagesSelectedCount', { count: selectedLanguages.length })}
              </span>
              <InfoTooltip content={t('languagesTooltip')} />
            </p>
          </button>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="yv-pill text-xs"
              onClick={() => setSelectedLanguages(TOP_LANGUAGES)}
            >
              {t('topLanguagesButton', { count: TOP_LANGUAGES.length })}
            </button>
            <button
              type="button"
              className="yv-pill text-xs"
              onClick={() => setSelectedLanguages(CORE_LANGUAGES)}
            >
              {t('coreLanguagesButton', { count: CORE_LANGUAGES.length })}
            </button>
            <button
              type="button"
              className="yv-pill text-xs"
              onClick={() => setSelectedLanguages(ALL_LANGUAGE_CODES)}
            >
              {t('allLanguagesButton', { count: ALL_LANGUAGE_CODES.length })}
            </button>
            <button
              type="button"
              className="yv-pill text-xs"
              onClick={() => setSelectedLanguages([])}
            >
              {t('clearLanguagesButton')}
            </button>
          </div>
        </div>

        {langSelectorOpen && (
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {SORTED_LANGUAGE_CODES.map((lang) => {
              const selected = selectedLanguages.includes(lang);
              const versionId = AUDIO_BIBLE_VERSIONS[lang];
              return (
                <label
                  key={lang}
                  className={`flex cursor-pointer items-center gap-2 rounded-[var(--yv-radius-pill)] border px-3 py-2 text-xs transition hover:bg-[rgba(18,18,18,0.04)] ${
                    selected
                      ? 'border-[var(--yv-border-interactive)] bg-[rgba(18,18,18,0.06)]'
                      : 'border-border bg-cream'
                  }`}
                  title={t('languageVersionTooltip', { languageName: resolveName(lang), versionId })}
                >
                  <input
                    type="checkbox"
                    className="size-3.5 shrink-0 accent-charcoal"
                    checked={selected}
                    onChange={() => toggleLanguage(lang)}
                  />
                  <span className="min-w-0">
                    <span className="block truncate font-mono font-semibold text-charcoal">
                      {lang}
                    </span>
                    <span className="block truncate text-muted">{versionId}</span>
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </section>

      {/* Output */}
      <section className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={`yv-tab ${outputTab === 'liquid' ? 'yv-tab-active' : ''}`}
            onClick={() => setOutputTab('liquid')}
          >
            <span className="inline-flex items-center gap-1.5">
              {t('brazeLiquidTab')} <InfoTooltip content={t('brazeLiquidTooltip')} />
            </span>
          </button>
          <button
            type="button"
            className={`yv-tab ${outputTab === 'urls' ? 'yv-tab-active' : ''}`}
            onClick={() => setOutputTab('urls')}
          >
            {t('individualUrlsTab', { count: generatedUrls.length })}
          </button>
        </div>

        {outputTab === 'liquid' && (
          <div className="yv-panel p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <p className="yv-eyebrow">{t('generatedLiquidLabel')}</p>
              <button
                type="button"
                className="yv-button-ghost !px-3 !py-2 text-xs"
                onClick={copyLiquid}
                disabled={!brazeOutput}
              >
                {copiedLiquid ? t('copiedButton') : t('copyButton')}
              </button>
            </div>
            <pre className="yv-code rounded-[18px] px-4 py-4 text-xs overflow-x-auto whitespace-pre-wrap break-all">
              {brazeOutput || t('liquidEmptyState')}
            </pre>
          </div>
        )}

        {outputTab === 'urls' && (
          <div className="yv-panel overflow-hidden">
            {generatedUrls.length === 0 ? (
              <p className="p-4 text-sm text-muted">
                {t('urlsEmptyState')}
              </p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-[rgba(18,18,18,0.03)]">
                    <th className="px-4 py-3 text-start text-xs font-semibold uppercase tracking-[0.1em] text-muted">
                      {t('tableHeaderLanguage')}
                    </th>
                    <th className="px-4 py-3 text-start text-xs font-semibold uppercase tracking-[0.1em] text-muted">
                      {t('tableHeaderVersionId')}
                    </th>
                    <th className="px-4 py-3 text-start text-xs font-semibold uppercase tracking-[0.1em] text-muted">
                      {t('tableHeaderUrl')}
                    </th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {generatedUrls.map(({ lang, versionId, url }) => (
                    <tr
                      key={lang}
                      className="border-b border-border last:border-0 hover:bg-[rgba(18,18,18,0.03)]"
                    >
                      <td className="px-4 py-3">
                        <span className="font-mono font-semibold text-charcoal">{lang}</span>
                        <span className="ms-2 text-xs text-muted">{resolveName(lang)}</span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted">{versionId}</td>
                      <td className="px-4 py-3 max-w-xs">
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="break-all font-mono text-xs text-charcoal hover:underline"
                        >
                          {url}
                        </a>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          className="yv-button-ghost !px-3 !py-2 text-xs whitespace-nowrap"
                          onClick={() => copyUrl(url)}
                        >
                          {copiedUrl === url ? t('copiedButton') : t('copyButton')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
