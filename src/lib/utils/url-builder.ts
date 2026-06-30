import { buildUtmQuery } from "./utm";

/**
 * Normalize a raw placeholder token (e.g. `{{Data.storyId}}`, `{PLAN_ID}`)
 * into a stable lower_snake_case key.
 */
export function normalizePlaceholderName(raw: string): string {
  const trimmed = String(raw || "").trim();
  const withoutBraces = trimmed.replace(/\{\{|\}\}|\{|\}|\s+/g, "");
  const removedData = withoutBraces.replace(/(?:^|\.)Data(?:\.)?/g, "");
  const noLeadingDots = removedData.replace(/^\.+/, "");
  const dottedToUnderscore = noLeadingDots.replace(/\./g, "_");
  return dottedToUnderscore
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9_]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

/**
 * Convert a lower_snake_case key into a human-readable Title Case label.
 * The word "id" is rendered as uppercase "ID".
 */
export function toTitleCaseFromKey(key: string): string {
  const words = String(key || "").split("_").filter(Boolean);
  return words
    .map((word) =>
      word.toUpperCase() === "ID"
        ? "ID"
        : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(" ");
}

/**
 * Return a helpful hint string for well-known placeholder keys.
 */
export function placeholderHint(key: string): string {
  const upper = String(key || "").toUpperCase();
  if (upper === "USFM") return "e.g., JHN.3.16 or JHN.3.16-18";
  if (upper === "LANGUAGE_TAG") return "e.g., en or en-US";
  if (upper === "PLAN_ID") return "e.g., 60325 or full plan URL";
  if (upper.endsWith("_ID")) return "letters, numbers, underscore or hyphen";
  if (upper === "VERSION_ID") return "e.g., 1";
  return "";
}

/**
 * Extract placeholder tokens from a URL template string.
 * Supports both single-brace and double-brace notation.
 * Returns deduplicated entries keyed by the normalized name.
 */
export function extractPlaceholders(
  template: string,
): Array<{ key: string; raw: string }> {
  const found = new Map<string, string>();
  const scan = (regex: RegExp) => {
    const source = template || "";
    let match;
    while ((match = regex.exec(source))) {
      const raw = match[1] || match[0];
      const key = normalizePlaceholderName(raw);
      if (key) found.set(key, raw);
    }
  };
  scan(/\{\s*([^{}]+?)\s*\}/g);
  scan(/\{\{\s*([^{}]+?)\s*\}\}/g);
  return Array.from(found.entries()).map(([key, raw]) => ({ key, raw }));
}

/**
 * Replace placeholder tokens in a template with URI-encoded values.
 * Handles both double-brace and single-brace notation.
 */
export function substitutePlaceholders(
  templateStr: string,
  vals: Record<string, string>,
): string {
  let out = templateStr;
  out = out.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_, inner) =>
    encodeURIComponent(vals[normalizePlaceholderName(inner)] || ""),
  );
  out = out.replace(/\{\s*([^{}]+?)\s*\}/g, (_, inner) =>
    encodeURIComponent(vals[normalizePlaceholderName(inner)] || ""),
  );
  return out;
}

/**
 * Append query parameters to an absolute URL (https or http).
 * Empty values are skipped.
 * Uses encodeURIComponent (produces %20 for spaces, not +).
 */
export function appendQuery(
  url: string,
  query: Record<string, string>,
): string {
  if (!/^https?:/i.test(url)) return url;
  const pairs = Object.entries(query || {})
    .filter(([, value]) => value != null && String(value).trim() !== "")
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
  if (pairs.length === 0) return url;
  const hashIdx = url.indexOf("#");
  const [base, hash] = hashIdx >= 0
    ? [url.slice(0, hashIdx), url.slice(hashIdx)]
    : [url, ""];
  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}${pairs.join("&")}${hash}`;
}

/**
 * Append query parameters to any URL shape: absolute, relative, or fragment.
 * Falls back to manual string manipulation for non-absolute URLs.
 * Uses encodeURIComponent (produces %20 for spaces, not +).
 */
export function appendQueryAny(
  url: string,
  query: Record<string, string>,
): string {
  if (/^https?:/i.test(url)) return appendQuery(url, query);
  const [baseNoHash, hash = ""] = url.split("#", 2);
  const [prefix, q = ""] = baseNoHash.split("?", 2);
  const pairs = Object.entries(query || {})
    .filter(([, value]) => value != null && String(value).trim() !== "")
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
  if (pairs.length === 0) {
    return `${prefix}${q ? `?${q}` : ""}${hash ? `#${hash}` : ""}`;
  }
  const qs = q ? `${q}&${pairs.join("&")}` : pairs.join("&");
  return `${prefix}?${qs}${hash ? `#${hash}` : ""}`;
}

/**
 * Compose the full resolved URL from a template, placeholder values,
 * and optional UTM parameters.
 */
export function buildResolvedUrl(params: {
  template: string;
  values: Record<string, string>;
  utm?: Record<string, string>;
  includeUtm?: boolean;
}): string {
  const { template, values, utm, includeUtm } = params;
  if (!template || template === "__PARTNER_GUIDES__") return "";

  const substituted = substitutePlaceholders(template, values);

  // Collect optional query parameters (keys starting with "opt_").
  const optEntries = Object.entries(values || {})
    .filter(([key]) => key.startsWith("opt_"))
    .reduce((acc: Record<string, string>, [key, value]) => {
      if (String(value || "").trim() === "") return acc;
      acc[key.replace(/^opt_/, "")] = value;
      return acc;
    }, {});

  const withOptions = appendQueryAny(substituted, optEntries);

  return includeUtm && utm
    ? appendQuery(withOptions, buildUtmQuery(utm))
    : withOptions;
}
