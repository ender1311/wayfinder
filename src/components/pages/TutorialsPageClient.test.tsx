import { describe, expect, it, mock } from "bun:test";
import { render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

// Mock narrow seams: use-locale-preference needs React Query + router;
// next/navigation needs the Next.js runtime. Neither is exercised for real here.
mock.module("@/hooks/use-locale-preference", () => ({
  useLocalePreference: () => ({ locale: "en", setLocale: async () => {}, isUpdating: false }),
}));

mock.module("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
  usePathname: () => "/tutorials",
}));

import TutorialsPageClient from "./TutorialsPageClient";

// SENTINEL value is distinct from the English string — proves the catalog path
// is wired, not that the hardcoded English fallback leaked through.
const messages = {
  common: { language: "Language" },
  tutorials: {
    title: "Tutorials",
    heroTitle: "SENTINEL_HERO",
    lead: "Short, friendly walkthroughs for every tool.",
    guideCount: "{count, plural, one {# guide · sound on for narration} other {# guides · sound on for narration}}",
    orientationLabel: "Video orientation",
    landscape: "Landscape",
    portrait: "Portrait",
    items: {
      "deeplink-builder": {
        title: "DeepLink Builder",
        blurb: "Turn any YouVersion content into a shareable link and QR code.",
        steps: ["Give your link a Campaign name."],
      },
      "plan-collections": {
        title: "Plan Collections",
        blurb: "Browse YouVersion reading plans across every language.",
        steps: ["Choose a collection set."],
      },
      "prayer-builder": {
        title: "Prayer Builder",
        blurb: "Write a prayer and share it.",
        steps: ["Choose your language."],
      },
      "audio-bible": {
        title: "Audio Bible",
        blurb: "Build audio Bible links.",
        steps: ["Choose the book, chapter, and verses."],
      },
      "deeplink-inventory": {
        title: "Deeplink Inventory",
        blurb: "A searchable menu of destinations.",
        steps: ["Search, or browse the categories."],
      },
      "custom-qr": {
        title: "Custom QR",
        blurb: "Turn any web link into a trackable QR code.",
        steps: ["Paste your link into the Main URL box."],
      },
    },
  },
};

describe("TutorialsPageClient i18n", () => {
  it("renders the localized hero title from the catalog (sentinel proves wiring)", () => {
    const { getByText } = render(
      <NextIntlClientProvider locale="en" messages={messages}>
        <TutorialsPageClient />
      </NextIntlClientProvider>,
    );
    // SENTINEL_HERO is only present if t("heroTitle") is used; hardcoded English would fail
    expect(getByText("SENTINEL_HERO")).toBeDefined();
  });

  it("renders orientation toggle labels", () => {
    const { getAllByText } = render(
      <NextIntlClientProvider locale="en" messages={messages}>
        <TutorialsPageClient />
      </NextIntlClientProvider>,
    );
    expect(getAllByText("Landscape").length).toBeGreaterThan(0);
    expect(getAllByText("Portrait").length).toBeGreaterThan(0);
  });
});
