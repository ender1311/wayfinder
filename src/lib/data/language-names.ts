/**
 * Language name mappings for locale codes
 * Maps ISO 639-1/639-2 codes and regional variants to full language names
 */

export const LANGUAGE_NAMES: Record<string, string> = {
  // Common languages
  en: "English",
  es: "Spanish",
  fr: "French",
  pt: "Portuguese",
  de: "German",
  it: "Italian",
  nl: "Dutch",
  ru: "Russian",
  ja: "Japanese",
  ko: "Korean",
  zh: "Chinese",
  ar: "Arabic",

  // African languages
  af: "Afrikaans",
  sw: "Swahili",
  zu: "Zulu",
  xh: "Xhosa",
  yo: "Yoruba",
  ig: "Igbo",
  sn: "Shona",
  mg: "Malagasy",
  am: "Amharic",
  so: "Somali",
  rw: "Kinyarwanda",
  nd: "Northern Ndebele",
  tn: "Tswana",

  // European languages
  pl: "Polish",
  ro: "Romanian",
  uk: "Ukrainian",
  cs: "Czech",
  sk: "Slovak",
  hu: "Hungarian",
  bg: "Bulgarian",
  hr: "Croatian",
  sr: "Serbian",
  sl: "Slovenian",
  mk: "Macedonian",
  sq: "Albanian",
  el: "Greek",
  tr: "Turkish",
  da: "Danish",
  sv: "Swedish",
  no: "Norwegian",
  fi: "Finnish",
  is: "Icelandic",
  lt: "Lithuanian",
  lv: "Latvian",
  et: "Estonian",
  be: "Belarusian",
  cy: "Welsh",
  ga: "Irish",
  gl: "Galician",
  ca: "Catalan",
  eu: "Basque",
  fo: "Faroese",

  // Asian languages
  hi: "Hindi",
  th: "Thai",
  vi: "Vietnamese",
  id: "Indonesian",
  ms: "Malay",
  tl: "Tagalog",
  ta: "Tamil",
  te: "Telugu",
  ml: "Malayalam",
  kn: "Kannada",
  mr: "Marathi",
  bn: "Bengali",
  pa: "Punjabi",
  gu: "Gujarati",
  ur: "Urdu",
  fa: "Persian",
  he: "Hebrew",
  hy: "Armenian",
  ka: "Georgian",
  az: "Azerbaijani",
  km: "Khmer",
  lo: "Lao",
  my: "Burmese",
  mn: "Mongolian",
  si: "Sinhala",
  ne: "Nepali",

  // Other languages
  ht: "Haitian Creole",
  tw: "Twi",
  ti: "Tigrinya",
  kmr: "Kurmanji Kurdish",
  ku: "Kurdish",
  gn: "Guarani",

  // Regional variants
  zh_CN: "Chinese (Simplified)",
  zh_TW: "Chinese (Traditional)",
  zh_HK: "Chinese (Hong Kong)",
  pt_PT: "Portuguese (Portugal)",
  pt_BR: "Portuguese (Brazil)",
  es_ES: "Spanish (Spain)",
  es_LA: "Spanish (Latin America)",
  en_US: "English (US)",
  en_GB: "English (UK)",
  fr_CA: "French (Canada)",
  ku_IQ: "Kurdish (Iraq)",
  my_MM: "Burmese (Myanmar)",
};

export type LanguageDisplayMode =
  | "language_locale"
  | "language_only"
  | "locale_only"
  | "locale_language";

export const DISPLAY_MODE_LABELS: Record<LanguageDisplayMode, string> = {
  language_locale: "Language (locale)",
  language_only: "Language only",
  locale_only: "Locale only",
  locale_language: "Locale (language)",
};

/**
 * Get the full language name for a locale code
 */
export function getLanguageName(locale: string): string {
  return (
    LANGUAGE_NAMES[locale] || LANGUAGE_NAMES[locale.replace("_", "-")] || locale
  );
}

/**
 * Format a locale code according to the display mode.
 *
 * @param nameResolver - optional function to look up a localized language name;
 *   defaults to the English `getLanguageName` fallback. Components that have
 *   access to next-intl translations should pass their own resolver so strings
 *   render in the active UI locale.
 */
export function formatLanguageDisplay(
  locale: string,
  mode: LanguageDisplayMode,
  nameResolver: (code: string) => string = getLanguageName,
): string {
  const name = nameResolver(locale);
  const hasName = name !== locale;

  switch (mode) {
    case "language_locale":
      return hasName ? `${name} (${locale})` : locale;
    case "language_only":
      return name;
    case "locale_only":
      return locale;
    case "locale_language":
      return hasName ? `${locale} (${name})` : locale;
    default:
      return locale;
  }
}
