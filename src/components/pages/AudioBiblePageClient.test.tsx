import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import AudioBiblePageClient from "@/components/pages/AudioBiblePageClient";

// Minimal messages covering every key the component reads.
// SENTINEL values prove the catalog path is wired — an assertion equal to the
// English string would pass even if t() were not called.
const messages = {
  books: {
    // Populate all 66 with the USFM code as value so we can assert localized
    // rendering without depending on English strings. LUK is the default
    // bookUsfm initial state, so its sentinel will appear in the rendered DOM.
    GEN: "GEN", EXO: "EXO", LEV: "LEV", NUM: "NUM", DEU: "DEU",
    JOS: "JOS", JDG: "JDG", RUT: "RUT",
    "1SA": "1SA", "2SA": "2SA", "1KI": "1KI", "2KI": "2KI",
    "1CH": "1CH", "2CH": "2CH", EZR: "EZR", NEH: "NEH", EST: "EST",
    JOB: "JOB", PSA: "PSA", PRO: "PRO", ECC: "ECC", SNG: "SNG",
    ISA: "ISA", JER: "JER", LAM: "LAM", EZK: "EZK", DAN: "DAN",
    HOS: "HOS", JOL: "JOL", AMO: "AMO", OBA: "OBA", JON: "JON",
    MIC: "MIC", NAM: "NAM", HAB: "HAB", ZEP: "ZEP", HAG: "HAG",
    ZEC: "ZEC", MAL: "MAL", MAT: "MAT", MRK: "MRK", LUK: "SENTINEL_LUK",
    JHN: "JHN", ACT: "ACT", ROM: "ROM",
    "1CO": "1CO", "2CO": "2CO", GAL: "GAL", EPH: "EPH", PHP: "PHP",
    COL: "COL", "1TH": "1TH", "2TH": "2TH", "1TI": "1TI", "2TI": "2TI",
    TIT: "TIT", PHM: "PHM", HEB: "HEB", JAS: "JAS",
    "1PE": "1PE", "2PE": "2PE", "1JN": "1JN", "2JN": "2JN", "3JN": "3JN",
    JUD: "JUD", REV: "REV",
  },
  audio: {
    eyebrow: "Audio Bible",
    heading: "SENTINEL_AUDIO",
    description:
      "Generates Bible.com audio URLs and Braze Liquid templates for multi-language campaigns. Pick a passage and languages, then copy the Liquid directly into Braze.",
    passageSectionLabel: "Passage",
    bookLabel: "Book",
    oldTestamentGroup: "Old Testament",
    newTestamentGroup: "New Testament",
    chapterLabel: "Chapter",
    chapterPlaceholder: "e.g. 24",
    verseLabel: "Verse / range",
    versePlaceholder: "e.g. 1 or 1-5",
    audioToggleLabel: "Include",
    audioTooltip:
      "Appends ?audio=true to the URL, opening the Bible in audio playback mode. Disable this for a standard visual reading link.",
    utmSectionLabel: "UTM tracking (optional)",
    utmCampaignLabel: "Campaign",
    utmCampaignTooltip:
      "Identifies this campaign in analytics. Use a consistent format like YYYY-MM-description (e.g. 2026-03-easter-challenge).",
    utmCampaignPlaceholder: "e.g. 2026-03-easter-challenge",
    utmSourceLabel: "Source",
    utmSourceTooltip:
      "The traffic source. Defaults to ContentCard for Braze in-app content cards. Change to match your delivery channel.",
    utmSourcePlaceholder: "ContentCard",
    utmMediumLabel: "Medium",
    utmMediumTooltip:
      "The marketing medium. Defaults to contentCard for Braze delivery. Change to email, push, or your channel type.",
    utmMediumPlaceholder: "contentCard",
    languagesLabel: "Languages",
    languagesSelectedCount: "({count} selected)",
    languagesTooltip:
      "Top: the most-used YouVersion app languages. Core: languages with 1M+ active users. All: every supported language with an audio Bible version.",
    topLanguagesButton: "Top {count}",
    coreLanguagesButton: "Core ({count})",
    allLanguagesButton: "All ({count})",
    clearLanguagesButton: "Clear",
    brazeLiquidTab: "Braze Liquid",
    brazeLiquidTooltip:
      "Paste this template directly into Braze's message editor. The liquid variable routes each user to their language's audio URL automatically based on their language_preference custom attribute.",
    individualUrlsTab: "Individual URLs ({count})",
    generatedLiquidLabel: "Generated Liquid",
    copyButton: "Copy",
    copiedButton: "Copied!",
    liquidEmptyState:
      "— select a book, chapter, and at least one language to generate —",
    urlsEmptyState:
      "Select a book, chapter, and at least one language to generate URLs.",
    tableHeaderLanguage: "Language",
    tableHeaderVersionId: "Version ID",
    tableHeaderUrl: "URL",
    languageVersionTooltip: "{languageName} — version {versionId}",
  },
};

function renderWithProvider() {
  return render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <AudioBiblePageClient />
    </NextIntlClientProvider>,
  );
}

describe("AudioBiblePageClient i18n", () => {
  it("renders the localized hero heading from the catalog (sentinel proves wiring)", () => {
    renderWithProvider();
    // SENTINEL_AUDIO is only present if t("heading") is used;
    // a hardcoded English string would not match.
    expect(screen.getByText("SENTINEL_AUDIO")).toBeDefined();
  });

  it("renders the passage section label from the catalog", () => {
    renderWithProvider();
    expect(screen.getByText(messages.audio.passageSectionLabel)).toBeDefined();
  });

  it("renders the UTM section label from the catalog", () => {
    renderWithProvider();
    expect(screen.getByText(messages.audio.utmSectionLabel)).toBeDefined();
  });

  it("renders the Braze Liquid tab label from the catalog", () => {
    renderWithProvider();
    // The Braze Liquid tab text is present in the button
    const brazeLiquidButtons = screen
      .getAllByRole("button")
      .filter((el) => el.textContent?.includes(messages.audio.brazeLiquidTab));
    expect(brazeLiquidButtons.length).toBeGreaterThan(0);
  });

  it("renders the Copy button label from the catalog", () => {
    renderWithProvider();
    const copyButtons = screen
      .getAllByRole("button")
      .filter((el) => el.textContent?.trim() === messages.audio.copyButton);
    expect(copyButtons.length).toBeGreaterThan(0);
  });

  it("renders a localized book name from the books catalog (sentinel proves tBook() is wired)", () => {
    renderWithProvider();
    // The initial book is LUK; its option text is "SENTINEL_LUK (LUK)".
    // If tBook() is not called the data-file English name "Luke" would appear instead.
    const options = screen.getAllByRole("option");
    const lukOption = options.find((el) => el.getAttribute("value") === "LUK");
    expect(lukOption).toBeDefined();
    expect(lukOption?.textContent).toContain("SENTINEL_LUK");
  });
});
