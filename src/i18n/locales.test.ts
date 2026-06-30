import { describe, expect, it } from "bun:test";
import {
  DEFAULT_LOCALE,
  SUPPORTED_CODES,
  SUPPORTED_LOCALES,
  getDir,
  isSupportedLocale,
  resolveLocale,
  resolveNearest,
} from "./locales";

describe("locale registry", () => {
  it("has exactly one RTL locale (ar) and en as default", () => {
    expect(DEFAULT_LOCALE).toBe("en");
    expect(SUPPORTED_LOCALES.filter((l) => l.dir === "rtl").map((l) => l.code)).toEqual(["ar"]);
  });

  it("SUPPORTED_CODES lists every locale's code in order", () => {
    expect(SUPPORTED_CODES).toEqual(SUPPORTED_LOCALES.map((l) => l.code));
  });

  it("marks only Afrikaans as having no audio", () => {
    expect(SUPPORTED_LOCALES.filter((l) => !l.hasAudio).map((l) => l.code)).toEqual(["af"]);
  });

  it("recognises supported and rejects unknown codes", () => {
    expect(isSupportedLocale("pt-BR")).toBe(true);
    expect(isSupportedLocale("xx")).toBe(false);
  });

  it("reports direction, defaulting unknown to ltr", () => {
    expect(getDir("ar")).toBe("rtl");
    expect(getDir("en")).toBe("ltr");
    expect(getDir("xx")).toBe("ltr");
  });

  it("resolveNearest matches exact, then primary subtag, else default", () => {
    expect(resolveNearest("pt-BR,pt;q=0.9,en;q=0.8")).toBe("pt-BR");
    expect(resolveNearest("pt-PT,pt;q=0.9")).toBe("pt-BR"); // primary 'pt' -> pt-BR
    expect(resolveNearest("en-US,en;q=0.9")).toBe("en");
    expect(resolveNearest("ar-EG")).toBe("ar");
    expect(resolveNearest("zh-CN")).toBe("en");
    expect(resolveNearest(null)).toBe("en");
  });

  it("resolveLocale prefers a valid cookie over the header", () => {
    expect(resolveLocale("de", "fr-FR")).toBe("de");
    expect(resolveLocale("xx", "fr-FR")).toBe("fr"); // invalid cookie ignored
    expect(resolveLocale(undefined, "fr-FR")).toBe("fr");
  });
});
