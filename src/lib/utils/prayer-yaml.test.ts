import { describe, expect, test } from 'bun:test';
import {
  extractCampaignFromFilename,
  extractLanguageFromFilename,
  parsePrayerYaml,
} from './prayer-yaml';

describe('extractLanguageFromFilename', () => {
  test('extracts two-letter language code', () => {
    expect(extractLanguageFromFilename('good-friday-en.yml')).toBe('en');
  });

  test('extracts three-letter language code', () => {
    expect(extractLanguageFromFilename('prayer-kmr.yml')).toBe('kmr');
  });

  test('extracts regional variant with underscore', () => {
    expect(extractLanguageFromFilename('prayer-zh_CN.yml')).toBe('zh_CN');
  });

  test('extracts regional variant with hyphen and normalizes to underscore', () => {
    expect(extractLanguageFromFilename('prayer-pt-BR.yml')).toBe('pt_BR');
  });

  test('handles .yaml extension', () => {
    expect(extractLanguageFromFilename('prayer-es.yaml')).toBe('es');
  });

  test('returns null when no language suffix found', () => {
    expect(extractLanguageFromFilename('prayer.yml')).toBeNull();
    expect(extractLanguageFromFilename('file.txt')).toBeNull();
    expect(extractLanguageFromFilename('nolang')).toBeNull();
  });

  test('extracts from complex filename', () => {
    expect(extractLanguageFromFilename('2025-good-friday-prayer-zh_TW.yml')).toBe('zh_TW');
  });
});

describe('extractCampaignFromFilename', () => {
  test('strips the language suffix and extension', () => {
    expect(extractCampaignFromFilename('2026-06-prayer-feature-highlight-de.yml')).toBe(
      '2026-06-prayer-feature-highlight',
    );
  });

  test('strips a three-letter language code', () => {
    expect(extractCampaignFromFilename('good-friday-kmr.yml')).toBe('good-friday');
  });

  test('strips a regional variant with underscore', () => {
    expect(extractCampaignFromFilename('2025-good-friday-prayer-zh_TW.yml')).toBe(
      '2025-good-friday-prayer',
    );
  });

  test('strips a regional variant with hyphen', () => {
    expect(extractCampaignFromFilename('2025-good-friday-prayer-pt-BR.yml')).toBe(
      '2025-good-friday-prayer',
    );
  });

  test('handles the .yaml extension', () => {
    expect(extractCampaignFromFilename('prayer-es.yaml')).toBe('prayer');
  });

  test('strips only the extension when there is no language suffix', () => {
    expect(extractCampaignFromFilename('prayer.yml')).toBe('prayer');
  });
});

describe('parsePrayerYaml', () => {
  const validYaml = `title: "A Good Friday Prayer"
main_prayer:
  - "Jesus,"
  - "I grieve that the torture..."
  - "Amen."
`;

  test('parses valid YAML and joins paragraphs with double newline', () => {
    const result = parsePrayerYaml(validYaml, 'prayer-en.yml');
    expect('error' in result).toBe(false);
    if ('error' in result) return;
    expect(result.language).toBe('en');
    expect(result.title).toBe('A Good Friday Prayer');
    expect(result.description).toBe('Jesus,\n\nI grieve that the torture...\n\nAmen.');
  });

  test('populates languageName from language code', () => {
    const result = parsePrayerYaml(validYaml, 'prayer-en.yml');
    if ('error' in result) throw new Error(result.error);
    expect(result.languageName).toBe('English');
  });

  test('sets languageName to code when unknown', () => {
    const result = parsePrayerYaml(validYaml, 'prayer-xyz.yml');
    if ('error' in result) throw new Error(result.error);
    expect(result.languageName).toBe('xyz');
  });

  test('returns error for filename without language suffix', () => {
    const result = parsePrayerYaml(validYaml, 'prayer.yml');
    expect('error' in result).toBe(true);
  });

  test('returns error for invalid YAML', () => {
    const result = parsePrayerYaml(': bad: yaml: [unclosed', 'prayer-en.yml');
    expect('error' in result).toBe(true);
    if (!('error' in result)) return;
    expect(result.error).toContain('YAML parse error');
  });

  test('accepts main_prayer as a block scalar string', () => {
    const yaml = `title: "Test"\nmain_prayer: |\n  Jesus,\n\n  I grieve.\n\n  Amen.\n`;
    const result = parsePrayerYaml(yaml, 'prayer-en.yml');
    expect('error' in result).toBe(false);
    if ('error' in result) return;
    expect(result.description).toContain('Jesus,');
    expect(result.description).toContain('Amen.');
  });

  test('returns error when main_prayer is not a string or array', () => {
    const yaml = `title: "Test"\nmain_prayer: 42\n`;
    const result = parsePrayerYaml(yaml, 'prayer-en.yml');
    expect('error' in result).toBe(true);
    if (!('error' in result)) return;
    expect(result.error).toContain('main_prayer');
  });

  test('returns error when top-level is not an object', () => {
    const result = parsePrayerYaml('- just\n- an\n- array\n', 'prayer-en.yml');
    expect('error' in result).toBe(true);
  });

  test('handles missing title gracefully', () => {
    const yaml = `main_prayer:\n  - "Text"\n`;
    const result = parsePrayerYaml(yaml, 'prayer-es.yml');
    if ('error' in result) throw new Error(result.error);
    expect(result.title).toBe('');
    expect(result.language).toBe('es');
  });

  test('accepts prayer_text alias when main_prayer is absent', () => {
    const yaml = `title: "Test"\nprayer_text:\n  - "Jesus,"\n  - "Amen."\n`;
    const result = parsePrayerYaml(yaml, 'prayer-en.yml');
    if ('error' in result) throw new Error(result.error);
    expect(result.description).toBe('Jesus,\n\nAmen.');
  });

  test('accepts prayer_title alias when title is absent', () => {
    const yaml = `prayer_title: "Good Friday"\nmain_prayer:\n  - "Text"\n`;
    const result = parsePrayerYaml(yaml, 'prayer-en.yml');
    if ('error' in result) throw new Error(result.error);
    expect(result.title).toBe('Good Friday');
  });

  test('accepts prayer alias when main_prayer and prayer_text are absent', () => {
    const yaml = `prayer_title: "A Prayer to Love Others"\nprayer:\n  - "God, thank You for community."\n  - "In Jesus' name, Amen."\n`;
    const result = parsePrayerYaml(yaml, 'prayer-en.yml');
    if ('error' in result) throw new Error(result.error);
    expect(result.title).toBe('A Prayer to Love Others');
    expect(result.description).toBe(
      "God, thank You for community.\n\nIn Jesus' name, Amen.",
    );
  });

  test('accepts prayer as a block scalar string', () => {
    const yaml = `prayer_title: "Test"\nprayer: |\n  God,\n\n  Amen.\n`;
    const result = parsePrayerYaml(yaml, 'prayer-en.yml');
    if ('error' in result) throw new Error(result.error);
    expect(result.description).toContain('God,');
    expect(result.description).toContain('Amen.');
  });

  test('prayer_text takes precedence over prayer', () => {
    const yaml = `title: "T"\nprayer_text:\n  - "Primary"\nprayer:\n  - "Fallback"\n`;
    const result = parsePrayerYaml(yaml, 'prayer-en.yml');
    if ('error' in result) throw new Error(result.error);
    expect(result.description).toBe('Primary');
  });

  test('main_prayer takes precedence over prayer_text', () => {
    const yaml = `title: "T"\nmain_prayer:\n  - "Primary"\nprayer_text:\n  - "Fallback"\n`;
    const result = parsePrayerYaml(yaml, 'prayer-en.yml');
    if ('error' in result) throw new Error(result.error);
    expect(result.description).toBe('Primary');
  });

  test('title takes precedence over prayer_title', () => {
    const yaml = `title: "Primary"\nprayer_title: "Fallback"\nmain_prayer:\n  - "Text"\n`;
    const result = parsePrayerYaml(yaml, 'prayer-en.yml');
    if ('error' in result) throw new Error(result.error);
    expect(result.title).toBe('Primary');
  });

  test('stores the filename', () => {
    const result = parsePrayerYaml(validYaml, 'prayer-fr.yml');
    if ('error' in result) throw new Error(result.error);
    expect(result.filename).toBe('prayer-fr.yml');
  });
});
