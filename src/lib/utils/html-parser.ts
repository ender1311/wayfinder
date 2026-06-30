/**
 * Extracts plain text from HTML content, converting structural tags to
 * paragraph breaks and decoding common HTML entities.
 *
 * Works in both browser and server (Node / Bun) contexts — no DOM required.
 */

const ENTITY_MAP: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&apos;': "'",
  '&nbsp;': ' ',
};

/**
 * Decode named (`&amp;`) and numeric (`&#38;` / `&#x26;`) HTML entities using
 * a pure-regex approach that is safe for both server and browser runtimes.
 */
function decodeHtmlEntities(text: string): string {
  return text.replace(/&(?:#x([0-9a-fA-F]+)|#(\d+)|[a-zA-Z]+);/g, (match) => {
    // Named entity
    if (ENTITY_MAP[match] !== undefined) return ENTITY_MAP[match];

    // Hex numeric entity — &#x...;
    const hexMatch = match.match(/^&#x([0-9a-fA-F]+);$/);
    if (hexMatch) return String.fromCharCode(parseInt(hexMatch[1], 16));

    // Decimal numeric entity — &#...;
    const decMatch = match.match(/^&#(\d+);$/);
    if (decMatch) return String.fromCharCode(parseInt(decMatch[1], 10));

    // Unknown named entity — return as-is
    return match;
  });
}

export function extractPrayerText(htmlContent: string): string {
  const source = String(htmlContent || '');
  if (!source.trim()) return '';

  let normalized = source
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|blockquote|ul|ol)>/gi, '\n\n')
    .replace(/<li\b[^>]*>/gi, '- ')
    .replace(/<[^>]+>/g, '')
    .replace(/\u00a0/g, ' ');

  normalized = decodeHtmlEntities(normalized);

  const paragraphsByDoubleBreak = normalized
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.replace(/\n+/g, ' ').trim())
    .filter(Boolean);

  if (paragraphsByDoubleBreak.length > 0) {
    return paragraphsByDoubleBreak.join('\n\n');
  }

  const paragraphsBySingleBreak = normalized
    .split(/\n+/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  return paragraphsBySingleBreak.join('\n\n');
}
