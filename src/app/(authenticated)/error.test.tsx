/**
 * Sentinel test: verifies that error boundary i18n keys render via the
 * real NextIntlClientProvider (no next-intl mock, per project hygiene rules).
 */
import { describe, expect, it, mock } from "bun:test";
import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import ErrorBoundary from "@/app/(authenticated)/error";

// SENTINEL values — only appear if t() is called; English hardcode would not match.
const SENTINEL_HEADING = "SENTINEL_ERROR_HEADING";
const SENTINEL_TRY_AGAIN = "SENTINEL_TRY_AGAIN";

const errorMessages = {
  heading: SENTINEL_HEADING,
  body: "An unexpected error occurred. Please try again.",
  errorIdPrefix: "Error ID:",
  tryAgain: SENTINEL_TRY_AGAIN,
};

function renderError(errorOverrides: Partial<{ message: string; digest?: string }> = {}) {
  const err = Object.assign(new globalThis.Error("Test error"), errorOverrides) as globalThis.Error & { digest?: string };
  return render(
    <NextIntlClientProvider locale="en" messages={{ error: errorMessages }}>
      <ErrorBoundary error={err} reset={mock(() => {})} />
    </NextIntlClientProvider>,
  );
}

describe("Error boundary i18n sentinel", () => {
  it("SENTINEL: renders the heading from the error catalog (not hardcoded English)", () => {
    renderError();
    // SENTINEL_HEADING only appears if t('heading') is called from the error namespace.
    // A hardcoded "Something went wrong" would NOT match.
    expect(screen.getByText(SENTINEL_HEADING)).toBeDefined();
  });

  it("SENTINEL: renders the try-again button from the error catalog", () => {
    renderError();
    expect(screen.getByText(SENTINEL_TRY_AGAIN)).toBeDefined();
  });

  it("renders the error.digest as an Error ID when present", () => {
    renderError({ digest: "test-digest-123" });
    expect(screen.getByText(/test-digest-123/)).toBeDefined();
  });
});
