export interface LocaleDef {
  code: string;
  name: string;
  nativeName: string;
  dir: "ltr" | "rtl";
  hasAudio: boolean;
}

export const SUPPORTED_LOCALES: LocaleDef[] = [
  { code: "en", name: "English", nativeName: "English", dir: "ltr", hasAudio: true },
  { code: "es", name: "Spanish", nativeName: "Español", dir: "ltr", hasAudio: true },
  { code: "fr", name: "French", nativeName: "Français", dir: "ltr", hasAudio: true },
  { code: "pt-BR", name: "Portuguese (Brazil)", nativeName: "Português (Brasil)", dir: "ltr", hasAudio: true },
  { code: "de", name: "German", nativeName: "Deutsch", dir: "ltr", hasAudio: true },
  { code: "af", name: "Afrikaans", nativeName: "Afrikaans", dir: "ltr", hasAudio: false },
  { code: "ar", name: "Arabic", nativeName: "العربية", dir: "rtl", hasAudio: true },
];

export const DEFAULT_LOCALE = "en";
export const SUPPORTED_CODES = SUPPORTED_LOCALES.map((l) => l.code);

export function getLocaleDef(code: string): LocaleDef | undefined {
  return SUPPORTED_LOCALES.find((l) => l.code.toLowerCase() === code?.toLowerCase());
}

export function isSupportedLocale(code: string): boolean {
  return getLocaleDef(code) !== undefined;
}

export function getDir(code: string): "ltr" | "rtl" {
  return getLocaleDef(code)?.dir ?? "ltr";
}

// "pt-BR,pt;q=0.9,en;q=0.8" -> ["pt-BR","pt","en"] ordered by q desc
function parseAcceptLanguage(header: string): string[] {
  return header
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.find((p) => p.trim().startsWith("q="));
      const weight = q ? Number.parseFloat(q.split("=")[1]) : 1;
      return { tag: tag.trim(), weight: Number.isNaN(weight) ? 1 : weight };
    })
    .filter((t) => t.tag)
    .sort((a, b) => b.weight - a.weight)
    .map((t) => t.tag);
}

export function resolveNearest(acceptLanguage: string | null | undefined): string {
  if (!acceptLanguage) return DEFAULT_LOCALE;
  const tags = parseAcceptLanguage(acceptLanguage);
  // 1) exact match
  for (const tag of tags) {
    const exact = getLocaleDef(tag);
    if (exact) return exact.code;
  }
  // 2) primary subtag match (e.g. 'pt' -> 'pt-BR', 'en-US' -> 'en')
  for (const tag of tags) {
    const primary = tag.split("-")[0].toLowerCase();
    const match = SUPPORTED_LOCALES.find(
      (l) => l.code.split("-")[0].toLowerCase() === primary,
    );
    if (match) return match.code;
  }
  return DEFAULT_LOCALE;
}

export function resolveLocale(
  cookieLocale: string | null | undefined,
  acceptLanguage: string | null | undefined,
): string {
  if (cookieLocale && isSupportedLocale(cookieLocale)) return getLocaleDef(cookieLocale)!.code;
  return resolveNearest(acceptLanguage);
}
