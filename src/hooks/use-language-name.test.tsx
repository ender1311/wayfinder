/**
 * Regression test for the MISSING_MESSAGE log flood: useLanguageName must use
 * t.has() to probe the catalog (side-effect-free) instead of calling t() and
 * catching the throw. A code absent from the catalog must fall back to the
 * English name WITHOUT next-intl emitting a MISSING_MESSAGE error.
 *
 * Uses a real NextIntlClientProvider (no next-intl mock, per mock-hygiene).
 */
import { afterEach, describe, expect, it, mock } from "bun:test";
import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { useLanguageName } from "@/hooks/use-language-name";

// Catalog deliberately contains a name for "en" but NOT for "zz".
const messages = {
  languages: {
    names: {
      en: "SENTINEL_ENGLISH_NAME",
    },
  },
};

function Consumer({ code }: { code: string }) {
  const resolve = useLanguageName();
  return <span data-testid="out">{resolve(code)}</span>;
}

function renderWith(code: string, onError?: (e: unknown) => void) {
  return render(
    <NextIntlClientProvider locale="en" messages={messages} onError={onError}>
      <Consumer code={code} />
    </NextIntlClientProvider>,
  );
}

describe("useLanguageName", () => {
  afterEach(() => {
    mock.restore();
  });

  it("returns the catalog name when the code is present", () => {
    renderWith("en");
    expect(screen.getByTestId("out").textContent).toBe("SENTINEL_ENGLISH_NAME");
  });

  it("falls back to the English name for an absent code WITHOUT raising MISSING_MESSAGE", () => {
    const onError = mock(() => {});
    // "zz" is in neither the test catalog nor the English data map, so
    // getLanguageName returns the raw code — proving the fallback path ran.
    renderWith("zz", onError);
    expect(screen.getByTestId("out").textContent).toBe("zz");
    // The critical assertion: next-intl's error channel was never triggered,
    // i.e. t() was not called on a missing key.
    expect(onError).not.toHaveBeenCalled();
  });
});
