import { appendQueryAny } from '@/lib/utils/url-builder';
import type { Channel, DeeplinkEntry } from '@/lib/data/deeplink-inventory-data';

/**
 * Resolve a DeeplinkEntry URL template to a concrete URL.
 *
 * - Required param path substitution: leaves {KEY} literal when value is empty.
 * - Optional params: appended as query string only when non-empty.
 * - Channel variant: prefers channelVariants[channel] over urlTemplate when present.
 */
export function resolveInventoryUrl(
  entry: DeeplinkEntry,
  values: Record<string, string>,
  channel: Channel,
): string {
  const template =
    (entry.channelVariants && entry.channelVariants[channel]) ?? entry.urlTemplate;

  // Substitute {KEY} placeholders; leave literal when value is empty
  const substituted = template.replace(/\{([^}]+)\}/g, (match, key) => {
    const val = values[key];
    return val && val.trim() !== '' ? encodeURIComponent(val) : match;
  });

  // Append non-empty optional params as query string
  const optionalQuery: Record<string, string> = {};
  for (const param of entry.optionalParams) {
    const val = values[param.key];
    if (val && val.trim() !== '') {
      optionalQuery[param.key] = val;
    }
  }

  return appendQueryAny(substituted, optionalQuery);
}

/**
 * Filter deeplink entries by search query.
 * Matches case-insensitively across label, description, and category.
 * Returns all entries when query is empty.
 */
export function filterDeeplinks(
  entries: DeeplinkEntry[],
  query: string,
): DeeplinkEntry[] {
  if (!query.trim()) return entries;
  const lower = query.toLowerCase();
  return entries.filter(
    (e) =>
      e.label.toLowerCase().includes(lower) ||
      e.description.toLowerCase().includes(lower) ||
      e.category.toLowerCase().includes(lower),
  );
}
