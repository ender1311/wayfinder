import { describe, it, expect } from "bun:test";
import { selectTracks } from "./select-tracks";

const AUDIO = ["en", "es", "fr", "pt-BR", "de", "ar"];
const SUBS = ["en", "es", "fr", "pt-BR", "de", "af", "ar"];

describe("selectTracks", () => {
  it("locale in both sets, captions on → audio and subtitle both locale", () => {
    const result = selectTracks({
      locale: "fr",
      audioLangs: AUDIO,
      subtitleLangs: SUBS,
      captionsEnabled: true,
    });
    expect(result.audioLang).toBe("fr");
    expect(result.subtitleLang).toBe("fr");
  });

  it("af (audio absent, subtitle present), captions on → en audio, af subtitle", () => {
    const result = selectTracks({
      locale: "af",
      audioLangs: AUDIO,
      subtitleLangs: SUBS,
      captionsEnabled: true,
    });
    expect(result.audioLang).toBe("en");
    expect(result.subtitleLang).toBe("af");
  });

  it("captions off → subtitleLang null, audio still resolves", () => {
    const result = selectTracks({
      locale: "fr",
      audioLangs: AUDIO,
      subtitleLangs: SUBS,
      captionsEnabled: false,
    });
    expect(result.audioLang).toBe("fr");
    expect(result.subtitleLang).toBeNull();
  });

  it("locale not in audioLangs or subtitleLangs (zh), captions on → en audio, null subtitle", () => {
    const result = selectTracks({
      locale: "zh",
      audioLangs: AUDIO,
      subtitleLangs: SUBS,
      captionsEnabled: true,
    });
    expect(result.audioLang).toBe("en");
    expect(result.subtitleLang).toBeNull();
  });

  it("en locale, captions on → en audio, en subtitle", () => {
    const result = selectTracks({
      locale: "en",
      audioLangs: AUDIO,
      subtitleLangs: SUBS,
      captionsEnabled: true,
    });
    expect(result.audioLang).toBe("en");
    expect(result.subtitleLang).toBe("en");
  });

  it("pt-BR matched verbatim in both sets, captions on → pt-BR audio, pt-BR subtitle", () => {
    const result = selectTracks({
      locale: "pt-BR",
      audioLangs: AUDIO,
      subtitleLangs: SUBS,
      captionsEnabled: true,
    });
    expect(result.audioLang).toBe("pt-BR");
    expect(result.subtitleLang).toBe("pt-BR");
  });
});
