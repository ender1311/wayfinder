import { describe, expect, it, mock } from "bun:test";
import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import LanguageFilter from "@/components/plans/LanguageFilter";

const basePlansMessages = {
  filter: {
    toggleLabel: "Filter by Language",
    allPreset: "All ({count})",
    searchPlaceholder: "Search languages...",
    changeViewTitle: "Change view: {mode}",
    changeViewHeading: "Change View",
    selectAll: "Select All",
    clear: "Clear",
    selectedSummary: "{selected} of {total} {total, plural, one {language} other {languages}} selected",
  },
};

// Minimal messages with the English language-name catalog (sentinel values).
const enMessages = {
  plans: basePlansMessages,
  languages: {
    names: {
      en: "English",
      es: "Spanish",
      fr: "French",
      de: "German",
      pt: "Portuguese",
    },
    displayModes: {
      language_locale: "Language (locale)",
      language_only: "Language only",
      locale_only: "Locale only",
      locale_language: "Locale (language)",
    },
  },
};

// Minimal messages with Spanish locale names — sentinel for localized rendering.
const esMessages = {
  plans: basePlansMessages,
  languages: {
    names: {
      en: "inglés",
      es: "español",
      fr: "francés",
      de: "alemán",
      pt: "portugués",
    },
    displayModes: {
      language_locale: "Idioma (configuración regional)",
      language_only: "Solo idioma",
      locale_only: "Solo configuración regional",
      locale_language: "Configuración regional (idioma)",
    },
  },
};

function renderWithIntl(
  ui: React.ReactElement,
  locale = "en",
  messages: Record<string, unknown> = enMessages,
) {
  return render(
    <NextIntlClientProvider locale={locale} messages={messages}>
      {ui}
    </NextIntlClientProvider>
  );
}

describe("LanguageFilter", () => {
  it("shows a selection summary while collapsed", () => {
    renderWithIntl(
      <LanguageFilter
        allLanguages={["en", "es", "fr", "de", "pt"]}
        selectedLanguages={["en", "es", "fr"]}
        onFilterChange={mock(() => {})}
      />,
    );

    // Text appears in both the collapsed button summary and the expanded footer;
    // assert at least one instance is present.
    expect(screen.getAllByText(/3 of 5 languages selected/).length).toBeGreaterThan(0);
  });

  it("notifies the parent when the display mode changes", () => {
    const onDisplayModeChange = mock(() => {});
    renderWithIntl(
      <LanguageFilter
        allLanguages={["en", "es"]}
        selectedLanguages={["en"]}
        onFilterChange={mock(() => {})}
        displayMode="language_locale"
        onDisplayModeChange={onDisplayModeChange}
      />,
    );

    fireEvent.click(screen.getByText("Filter by Language"));
    fireEvent.click(screen.getByTitle(/Change view/));
    fireEvent.click(screen.getByText("Locale only"));

    expect(onDisplayModeChange).toHaveBeenCalledWith("locale_only");
  });

  it("SENTINEL: renders localized language names from the catalog (es locale)", () => {
    // Expand the filter so checkboxes are visible.
    renderWithIntl(
      <LanguageFilter
        allLanguages={["en", "es"]}
        selectedLanguages={[]}
        onFilterChange={mock(() => {})}
        displayMode="language_only"
      />,
      "es",
      esMessages,
    );

    // The collapsed toggle must be clicked first to reveal checkboxes.
    fireEvent.click(screen.getByText("Filter by Language"));

    // "inglés" and "español" must appear — these come from esMessages.languages.names
    // via the useLanguageName hook, NOT the English LANGUAGE_NAMES fallback.
    expect(screen.getByText("inglés")).toBeDefined();
    expect(screen.getByText("español")).toBeDefined();
  });
});
