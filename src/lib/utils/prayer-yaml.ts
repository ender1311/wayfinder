import jsYaml from 'js-yaml';
import { getLanguageName } from '@/lib/data/language-names';

export interface PrayerYamlContent {
  title: string;
  main_prayer: string[];
}

export interface ParsedPrayerFile {
  filename: string;
  language: string;
  languageName: string;
  title: string;
  description: string;
}

export interface PrayerYamlParseError {
  filename: string;
  error: string;
}

export interface PrayerYamlParseResult {
  parsed: ParsedPrayerFile[];
  errors: PrayerYamlParseError[];
}

const LANGUAGE_SUFFIX_RE = /-([a-z]{2,3}(?:[_-][A-Za-z]{2,3})?)\.ya?ml$/i;

export function extractLanguageFromFilename(filename: string): string | null {
  const match = LANGUAGE_SUFFIX_RE.exec(filename);
  if (!match) return null;
  return match[1].replace('-', '_');
}

const YAML_EXTENSION_RE = /\.ya?ml$/i;

export function extractCampaignFromFilename(filename: string): string {
  return filename.replace(LANGUAGE_SUFFIX_RE, '').replace(YAML_EXTENSION_RE, '');
}

export function parsePrayerYaml(
  content: string,
  filename: string,
): ParsedPrayerFile | PrayerYamlParseError {
  const language = extractLanguageFromFilename(filename);
  if (!language) {
    return {
      filename,
      error: `Cannot extract language from filename: "${filename}". Expected format: *-{lang}.yml`,
    };
  }

  let rawParsed: unknown;
  try {
    rawParsed = jsYaml.load(content);
  } catch (e) {
    return {
      filename,
      error: `YAML parse error: ${e instanceof Error ? e.message : String(e)}`,
    };
  }

  if (!rawParsed || typeof rawParsed !== 'object' || Array.isArray(rawParsed)) {
    return { filename, error: 'Invalid YAML: expected an object at the top level' };
  }

  const obj = rawParsed as Record<string, unknown>;

  const rawTitle = obj.title ?? obj.prayer_title;
  const rawPrayer = obj.main_prayer ?? obj.prayer_text ?? obj.prayer;

  if (!Array.isArray(rawPrayer) && typeof rawPrayer !== 'string') {
    return {
      filename,
      error:
        'Invalid YAML: expected "main_prayer", "prayer_text", or "prayer" as a string or array of strings',
    };
  }

  const title = typeof rawTitle === 'string' ? rawTitle : '';
  const description = Array.isArray(rawPrayer)
    ? (rawPrayer as unknown[]).map((p) => String(p)).join('\n\n')
    : String(rawPrayer).trim();

  return {
    filename,
    language,
    languageName: getLanguageName(language),
    title,
    description,
  };
}

export async function parsePrayerFiles(files: File[]): Promise<PrayerYamlParseResult> {
  const results = await Promise.all(
    files.map(async (file) => {
      const content = await file.text();
      return parsePrayerYaml(content, file.name);
    }),
  );

  const parsed: ParsedPrayerFile[] = [];
  const errors: PrayerYamlParseError[] = [];

  for (const result of results) {
    if ('error' in result) {
      errors.push(result);
    } else {
      parsed.push(result);
    }
  }

  return { parsed, errors };
}
