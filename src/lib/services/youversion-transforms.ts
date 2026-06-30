/**
 * Pure transform functions extracted from youversion-api.ts
 * These have zero server-side dependencies (no postgres, no cache, no fetch).
 */

// Language mapping for API compatibility
export const LANGUAGE_MAP: Record<string, string> = {
  "es-LA": "es",
  "es-ES": "es_ES",
  "pt-BR": "pt",
  "pt-PT": "pt_PT",
  "zh-CN": "zh_CN",
  "zh-TW": "zh_TW",
  "zh-HK": "zh_HK",
  "ku-IQ": "ku_IQ",
  "my-MM": "my_MM",
};

/**
 * Extract publisher from copyright text or other fields.
 *
 * Checks (in order):
 *   1. `author` field
 *   2. `publisher` field
 *   3. copyright.text  "thank X for providing" pattern
 *   4. copyright.text  "© Year Publisher" / "Copyright © Publisher" pattern
 *   5. `publisher_url` domain fallback
 */
export function extractPublisher(data: unknown): string | undefined {
  if (!data || typeof data !== "object") return undefined;

  const dataObj = data as Record<string, unknown>;

  // Try direct fields first
  if (dataObj.author && typeof dataObj.author === "string") {
    return dataObj.author;
  }
  if (dataObj.publisher && typeof dataObj.publisher === "string") {
    return dataObj.publisher;
  }

  // Try to extract from copyright text
  // API returns copyright.text as an object with language keys (e.g., {en: "...", default: "..."})
  // or as a direct string for backward compatibility
  let copyrightText: string | undefined;

  const copyright = dataObj.copyright as
    | { text?: string | { en?: string; default?: string } }
    | undefined;
  if (copyright?.text) {
    if (typeof copyright.text === "string") {
      copyrightText = copyright.text;
    } else if (typeof copyright.text === "object") {
      // Try 'en' first, then 'default' fallback
      copyrightText = copyright.text.en || copyright.text.default;
    }
  }

  if (copyrightText && typeof copyrightText === "string") {
    // Pattern: "We would like to thank X for providing"
    const thankPattern = /thank\s+(.+?)\s+for\s+providing/i;
    const thankMatch = copyrightText.match(thankPattern);
    if (thankMatch && thankMatch[1]) {
      return thankMatch[1].trim();
    }

    // Pattern: "© year Publisher" or "Copyright © Publisher"
    const copyrightPattern =
      /(?:©|copyright\s*©?)\s*(?:\d{4})?\s*(.+?)(?:\.|$)/i;
    const copyrightMatch = copyrightText.match(copyrightPattern);
    if (copyrightMatch && copyrightMatch[1]) {
      return copyrightMatch[1].trim();
    }
  }

  // Fallback to publisher_url domain
  if (dataObj.publisher_url && typeof dataObj.publisher_url === "string") {
    try {
      const url = new URL(dataObj.publisher_url);
      return url.hostname.replace("www.", "");
    } catch {
      // Invalid URL
    }
  }

  return undefined;
}

/**
 * Extract a numeric day count from raw API values.
 *
 * The YouVersion API may return `total_days` and/or `days` as either a number
 * or a string.  `total_days` takes priority over `days`.
 *
 * Returns `0` when neither value is usable (callers decide how to interpret 0).
 */
export function extractDays(
  rawDays: unknown,
  rawTotalDays: unknown,
): number {
  // Prioritize total_days (what API actually returns)
  if (rawTotalDays !== undefined && rawTotalDays !== null) {
    if (typeof rawTotalDays === "number") {
      return isNaN(rawTotalDays) ? 0 : rawTotalDays;
    }
    if (typeof rawTotalDays === "string") {
      const parsed = parseInt(rawTotalDays, 10);
      return isNaN(parsed) ? 0 : parsed;
    }
  }

  // Fallback to days for compatibility
  if (rawDays !== undefined && rawDays !== null) {
    if (typeof rawDays === "number") {
      return isNaN(rawDays) ? 0 : rawDays;
    }
    if (typeof rawDays === "string") {
      const parsed = parseInt(rawDays, 10);
      return isNaN(parsed) ? 0 : parsed;
    }
  }

  return 0;
}

/**
 * Map a language tag using LANGUAGE_MAP, passing through unmapped tags.
 */
export function mapLanguageTag(tag: string): string {
  return LANGUAGE_MAP[tag] || tag;
}

/**
 * Construct a YouVersion plan URL from a plan ID.
 */
export function buildPlanUrl(planId: string): string {
  return `https://www.bible.com/reading-plans/${planId}`;
}
