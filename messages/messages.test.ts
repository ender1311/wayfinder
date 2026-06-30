import { describe, expect, it } from "bun:test";
import { SUPPORTED_CODES, DEFAULT_LOCALE } from "@/i18n/locales";

type Json = Record<string, unknown>;

function flatten(obj: Json, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) => {
    const path = prefix ? `${prefix}.${k}` : k;
    return v && typeof v === "object" && !Array.isArray(v)
      ? flatten(v as Json, path)
      : [path];
  });
}

async function loadKeys(locale: string): Promise<string[]> {
  const mod = (await import(`./${locale}.json`)).default as Json;
  return flatten(mod).sort();
}

describe("message catalog parity", () => {
  it("every locale has exactly the same keys as the source (en)", async () => {
    const enKeys = await loadKeys(DEFAULT_LOCALE);
    // Guard the source itself: an empty en catalog would make parity vacuously pass.
    expect(enKeys.length).toBeGreaterThan(0);
    for (const locale of SUPPORTED_CODES) {
      if (locale === DEFAULT_LOCALE) continue;
      const keys = await loadKeys(locale);
      const missing = enKeys.filter((k) => !keys.includes(k));
      const extra = keys.filter((k) => !enKeys.includes(k));
      expect({ locale, missing, extra }).toEqual({ locale, missing: [], extra: [] });
    }
  });

  it("includes the seeded common.copy key in every locale", async () => {
    for (const locale of SUPPORTED_CODES) {
      const keys = await loadKeys(locale);
      expect(keys).toContain("common.copy");
    }
  });
});
