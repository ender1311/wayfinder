import { AUDIO_BIBLE_VERSIONS } from '@/lib/data/audio-bible-versions';

export interface AudioUrlParams {
  bookUsfm: string;
  chapter: string;
  verse: string;
  audio: boolean;
  utmCampaign: string;
  utmSource: string;
  utmMedium: string;
}

export function buildAudioUrl(versionId: number, params: AudioUrlParams): string {
  const { bookUsfm, chapter, verse } = params;
  const trimmedVerse = verse.trim();
  const ref = trimmedVerse ? `${bookUsfm}.${chapter}.${trimmedVerse}` : `${bookUsfm}.${chapter}`;
  let url = `https://www.bible.com/bible/${versionId}/${ref}`;

  const qs: string[] = [];
  if (params.audio) qs.push('audio=true');
  if (params.utmMedium) qs.push(`utm_medium=${encodeURIComponent(params.utmMedium)}`);
  if (params.utmSource) qs.push(`utm_source=${encodeURIComponent(params.utmSource)}`);
  if (params.utmCampaign) qs.push(`utm_campaign=${encodeURIComponent(params.utmCampaign)}`);

  if (qs.length) url += '?' + qs.join('&');
  return url;
}

function getLiquidCondition(lang: string, condType: 'if' | 'elsif'): string {
  // zh family handled separately — this function is for non-zh langs
  if (lang.includes('_')) {
    // Exact match for variant codes (e.g. en_GB, ku_IQ, sr_cyrillic)
    return `{% ${condType} custom_attribute.\${language_tag} == '${lang}' or custom_attribute.\${language_tag} contains '${lang}' or custom_attribute.\${language_tag} == blank and \${language} == '${lang}' %}`;
  }
  return `{% ${condType} custom_attribute.\${language_tag} contains '${lang}' or custom_attribute.\${language_tag} == blank and \${language} == '${lang}' %}`;
}

/**
 * Generates the Braze Liquid multi-language conditional block for audio Bible URLs.
 *
 * Ordering rules:
 *  1. en_GB before en (so en_GB users don't fall through to the en block)
 *  2. en first among remaining
 *  3. All other non-zh codes alphabetically
 *  4. zh group (zh_TW / zh_CN) with nested check at end
 *  5. else fallback → English (version 111)
 */
export function buildBrazeLiquid(
  selectedLanguages: string[],
  params: AudioUrlParams
): string {
  if (selectedLanguages.length === 0) return '';

  const zhLangs = selectedLanguages.filter((l) => l.startsWith('zh'));
  const otherLangs = selectedLanguages.filter((l) => !l.startsWith('zh'));

  // Sort: en_GB must precede en (en_GB contains 'en', first-match wins in Liquid),
  // then en before all others, then alphabetically. Use explicit priority to avoid
  // a non-transitive comparator.
  const PRIORITY: Record<string, number> = { en_GB: 0, en: 1 };
  const sorted = [...otherLangs].sort((a, b) => {
    const pa = PRIORITY[a] ?? 2;
    const pb = PRIORITY[b] ?? 2;
    if (pa !== pb) return pa - pb;
    return a.localeCompare(b);
  });

  const fallbackVersionId = AUDIO_BIBLE_VERSIONS['en'] ?? 111;
  const fallbackUrl = buildAudioUrl(fallbackVersionId, params);

  const lines: string[] = [];
  let isFirst = true;

  for (const lang of sorted) {
    const versionId = AUDIO_BIBLE_VERSIONS[lang];
    if (!versionId) continue;
    const condType = isFirst ? 'if' : 'elsif';
    lines.push(getLiquidCondition(lang, condType));
    lines.push(buildAudioUrl(versionId, params));
    isFirst = false;
  }

  if (zhLangs.length > 0) {
    const condType = isFirst ? 'if' : 'elsif';
    lines.push(
      `{% ${condType} custom_attribute.\${language_tag} contains 'zh' or custom_attribute.\${language_tag} == blank and \${language} == 'zh' %}`
    );

    const hasZhTW = zhLangs.includes('zh_TW');
    const hasZhCN = zhLangs.includes('zh_CN');

    if (hasZhTW && hasZhCN) {
      lines.push(
        `{% if custom_attribute.\${language_tag} == 'zh_TW' or custom_attribute.\${language_tag} contains 'zh_Hant' %}`
      );
      lines.push(buildAudioUrl(AUDIO_BIBLE_VERSIONS['zh_TW']!, params));
      lines.push('{% else %}');
      lines.push(buildAudioUrl(AUDIO_BIBLE_VERSIONS['zh_CN']!, params));
      lines.push('{% endif %}');
    } else if (hasZhTW) {
      lines.push(buildAudioUrl(AUDIO_BIBLE_VERSIONS['zh_TW']!, params));
    } else {
      lines.push(buildAudioUrl(AUDIO_BIBLE_VERSIONS['zh_CN']!, params));
    }
    isFirst = false;
  }

  lines.push('{% else %}');
  lines.push(fallbackUrl);
  lines.push('{% endif %}');

  return lines.join('\n');
}
