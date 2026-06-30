export interface TrackSelection {
  audioLang: string;
  subtitleLang: string | null;
}

export function selectTracks(args: {
  locale: string;
  audioLangs: string[];
  subtitleLangs: string[];
  captionsEnabled: boolean;
}): TrackSelection {
  const { locale, audioLangs, subtitleLangs, captionsEnabled } = args;

  const audioLang = audioLangs.includes(locale) ? locale : "en";

  const subtitleLang =
    captionsEnabled && subtitleLangs.includes(locale) ? locale : null;

  return { audioLang, subtitleLang };
}
