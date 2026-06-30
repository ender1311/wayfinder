export interface PrayerLiquidLink {
  language: string;
  deeplink: string;
}

function sortLinks(links: PrayerLiquidLink[], fallbackLanguage: string): PrayerLiquidLink[] {
  return [...links].sort((a, b) => {
    // Fallback language always first
    if (a.language === fallbackLanguage && b.language !== fallbackLanguage) return -1;
    if (b.language === fallbackLanguage && a.language !== fallbackLanguage) return 1;

    // Regional variants (with _) before their base language
    const aIsRegional = a.language.includes('_');
    const bIsRegional = b.language.includes('_');
    if (aIsRegional && !bIsRegional && a.language.split('_')[0] === b.language) return -1;
    if (bIsRegional && !aIsRegional && b.language.split('_')[0] === a.language) return 1;

    return a.language.localeCompare(b.language);
  });
}

export function buildPrayerLiquidTemplate(
  links: PrayerLiquidLink[],
  fallbackLanguage = 'en',
): string {
  if (links.length === 0) return '';

  const sorted = sortLinks(links, fallbackLanguage);
  const fallbackLink = links.find((l) => l.language === fallbackLanguage) ?? links[0];

  const lines: string[] = [];

  sorted.forEach((link, i) => {
    if (i === 0) {
      if (link.language === fallbackLanguage) {
        lines.push(
          `{% if custom_attribute.\${language_tag} contains '${link.language}' or custom_attribute.\${language_tag} == blank %}`,
        );
      } else {
        lines.push(
          `{% if custom_attribute.\${language_tag} contains '${link.language}' %}`,
        );
      }
    } else {
      lines.push(
        `{% elsif custom_attribute.\${language_tag} contains '${link.language}' %}`,
      );
    }
    lines.push(link.deeplink);
  });

  lines.push('{% else %}');
  lines.push(fallbackLink.deeplink);
  lines.push('{% endif %}');

  return lines.join('\n');
}
