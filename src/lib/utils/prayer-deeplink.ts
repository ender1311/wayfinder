export const PRAYER_DEEPLINK_BASE_URL = "https://www.bible.com/prayers/add";

export interface PrayerDeeplinkInput {
  title: string;
  description: string;
  utmMedium?: string;
  utmSource?: string;
  utmCampaign?: string;
}

function normalizeMultilineText(value: string) {
  return String(value || "")
    .replace(/\r\n/g, "\n")
    .trim();
}

function encodeQueryPair(key: string, value: string) {
  return `${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
}

export function buildPrayerDeeplink({
  title,
  description,
  utmMedium,
  utmSource,
  utmCampaign,
}: PrayerDeeplinkInput) {
  const normalizedTitle = normalizeMultilineText(title);
  const normalizedDescription = normalizeMultilineText(description);

  const queryPairs: Array<[string, string]> = [];

  if (normalizedTitle) queryPairs.push(["title", normalizedTitle]);
  if (normalizedDescription)
    queryPairs.push(["description", normalizedDescription]);
  if (String(utmMedium || "").trim())
    queryPairs.push(["utm_medium", String(utmMedium).trim()]);
  if (String(utmSource || "").trim())
    queryPairs.push(["utm_source", String(utmSource).trim()]);
  if (String(utmCampaign || "").trim())
    queryPairs.push(["utm_campaign", String(utmCampaign).trim()]);

  if (queryPairs.length === 0) return PRAYER_DEEPLINK_BASE_URL;

  const query = queryPairs
    .map(([key, value]) => encodeQueryPair(key, value))
    .join("&");
  return `${PRAYER_DEEPLINK_BASE_URL}?${query}`;
}
