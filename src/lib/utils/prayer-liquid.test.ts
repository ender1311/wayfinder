import { describe, expect, test } from 'bun:test';
import { buildPrayerLiquidTemplate } from './prayer-liquid';

const EN_LINK = { language: 'en', deeplink: 'https://bible.com/prayers/add?title=En' };
const ES_LINK = { language: 'es', deeplink: 'https://bible.com/prayers/add?title=Es' };
const ZH_LINK = { language: 'zh', deeplink: 'https://bible.com/prayers/add?title=Zh' };
const ZH_CN_LINK = { language: 'zh_CN', deeplink: 'https://bible.com/prayers/add?title=ZhCN' };
const PT_LINK = { language: 'pt', deeplink: 'https://bible.com/prayers/add?title=Pt' };
const PT_BR_LINK = { language: 'pt_BR', deeplink: 'https://bible.com/prayers/add?title=PtBR' };

describe('buildPrayerLiquidTemplate', () => {
  test('returns empty string for empty links', () => {
    expect(buildPrayerLiquidTemplate([])).toBe('');
  });

  test('puts English first with blank fallback case', () => {
    const result = buildPrayerLiquidTemplate([ES_LINK, EN_LINK]);
    const lines = result.split('\n');
    expect(lines[0]).toContain("contains 'en'");
    expect(lines[0]).toContain('== blank');
    expect(lines[1]).toBe(EN_LINK.deeplink);
  });

  test('has {% else %} with English fallback at end', () => {
    const result = buildPrayerLiquidTemplate([EN_LINK, ES_LINK]);
    expect(result).toContain('{% else %}');
    expect(result).toContain('{% endif %}');
    const lines = result.split('\n');
    const elseIndex = lines.indexOf('{% else %}');
    expect(lines[elseIndex + 1]).toBe(EN_LINK.deeplink);
  });

  test('generates correct elsif for non-English', () => {
    const result = buildPrayerLiquidTemplate([EN_LINK, ES_LINK]);
    expect(result).toContain("{% elsif custom_attribute.${language_tag} contains 'es' %}");
  });

  test('places regional variant before base language', () => {
    const result = buildPrayerLiquidTemplate([EN_LINK, ZH_LINK, ZH_CN_LINK]);
    const lines = result.split('\n');
    const zhCNIdx = lines.findIndex((l) => l.includes("contains 'zh_CN'"));
    const zhIdx = lines.findIndex((l) => l.includes("contains 'zh'") && !l.includes('zh_CN'));
    expect(zhCNIdx).toBeGreaterThan(0);
    expect(zhIdx).toBeGreaterThan(0);
    expect(zhCNIdx).toBeLessThan(zhIdx);
  });

  test('places pt_BR before pt', () => {
    const result = buildPrayerLiquidTemplate([EN_LINK, PT_LINK, PT_BR_LINK]);
    const lines = result.split('\n');
    const ptBRIdx = lines.findIndex((l) => l.includes("contains 'pt_BR'"));
    const ptIdx = lines.findIndex((l) => l.includes("contains 'pt'") && !l.includes('pt_BR'));
    expect(ptBRIdx).toBeLessThan(ptIdx);
  });

  test('uses custom fallback language', () => {
    const result = buildPrayerLiquidTemplate([EN_LINK, ES_LINK], 'es');
    const lines = result.split('\n');
    expect(lines[0]).toContain("contains 'es'");
    expect(lines[0]).toContain('== blank');
    expect(lines[1]).toBe(ES_LINK.deeplink);
    // else block should use es deeplink
    const elseIndex = lines.indexOf('{% else %}');
    expect(lines[elseIndex + 1]).toBe(ES_LINK.deeplink);
  });

  test('single language produces if/else/endif', () => {
    const result = buildPrayerLiquidTemplate([EN_LINK]);
    expect(result).toContain('{% if');
    expect(result).toContain('{% else %}');
    expect(result).toContain('{% endif %}');
  });

  test('non-fallback first item does not include blank check', () => {
    const result = buildPrayerLiquidTemplate([EN_LINK, ES_LINK], 'en');
    const lines = result.split('\n');
    // English is first and has == blank
    expect(lines[0]).toContain('== blank');
    // Spanish should not have == blank
    const esLine = lines.find((l) => l.includes("contains 'es'"));
    expect(esLine).not.toContain('== blank');
  });
});
