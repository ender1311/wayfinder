import { afterEach, describe, expect, it, mock } from "bun:test";
import { fireEvent, render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

const setLocale = mock(async () => undefined);

// Mock only the narrow seam this test owns: use-locale-preference is not
// exercised for real by any other test file, so mocking it here is safe.
// Do NOT mock next-intl itself — it is used for real by app components and
// mock.module() leaks process-wide across test files.
mock.module("@/hooks/use-locale-preference", () => ({
  useLocalePreference: () => ({ locale: "en", setLocale, isUpdating: false }),
}));

import { LanguageSwitcher } from "./LanguageSwitcher";

afterEach(() => setLocale.mockClear());

const messages = {
  common: { language: "Language" },
  // Names are shown in the ACTIVE UI locale (here: en), not each locale's
  // native name — so the en provider yields English exonyms.
  localeNames: {
    en: "English",
    es: "Spanish",
    fr: "French",
    "pt-BR": "Portuguese (Brazil)",
    de: "German",
    af: "Afrikaans",
    ar: "Arabic",
  },
};

describe("LanguageSwitcher", () => {
  it("lists all supported locales by their name in the active UI locale", () => {
    const { getByRole } = render(
      <NextIntlClientProvider locale="en" messages={messages}>
        <LanguageSwitcher />
      </NextIntlClientProvider>,
    );
    const select = getByRole("combobox") as HTMLSelectElement;
    const labels = [...select.options].map((o) => o.textContent);
    // English UI => exonyms in English, not native "Español"/"العربية".
    expect(labels).toContain("Spanish");
    expect(labels).toContain("Arabic");
    expect(labels).not.toContain("العربية");
    expect(select.options.length).toBe(7);
  });

  it("calls setLocale when a new language is chosen", () => {
    const { getByRole } = render(
      <NextIntlClientProvider locale="en" messages={messages}>
        <LanguageSwitcher />
      </NextIntlClientProvider>,
    );
    const select = getByRole("combobox") as HTMLSelectElement;
    fireEvent.change(select, { target: { value: "es" } });
    expect(setLocale).toHaveBeenCalledWith("es");
  });
});
