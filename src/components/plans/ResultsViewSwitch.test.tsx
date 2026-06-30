import { describe, expect, it, mock } from "bun:test";
import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import ResultsViewSwitch from "@/components/plans/ResultsViewSwitch";

const messages = {
  plans: {
    resultsView: {
      ariaLabel: "Results view",
      collections: "Collections",
      plans: "Plans",
      languagesCount: "{count, plural, one {# language} other {# languages}}",
      plansCount: "{count, plural, one {# plan} other {# plans}}",
      loadingPlans: "loading",
    },
  },
};

function setup(
  overrides: Partial<{
    viewMode: "collections" | "plans";
    onChange: (mode: "collections" | "plans") => void;
    collectionsCount: number;
    plansCount: number;
    plansDisabled: boolean;
    plansLoading: boolean;
  }> = {},
) {
  const props = {
    viewMode: overrides.viewMode ?? ("collections" as const),
    onChange: overrides.onChange ?? mock(() => {}),
    collectionsCount: overrides.collectionsCount ?? 64,
    plansCount: overrides.plansCount ?? 1204,
    plansDisabled: overrides.plansDisabled ?? false,
    plansLoading: overrides.plansLoading ?? false,
  };
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <ResultsViewSwitch {...props} />
    </NextIntlClientProvider>
  );
  return props;
}

describe("ResultsViewSwitch", () => {
  it("renders both segments with their counts inside a labelled group", () => {
    setup();

    expect(screen.getByRole("group", { name: "Results view" })).toBeDefined();
    expect(screen.getByRole("button", { name: /Collections/ })).toBeDefined();
    expect(screen.getByRole("button", { name: /Plans/ })).toBeDefined();
    expect(screen.getByText("64 languages")).toBeDefined();
    expect(screen.getByText("1,204 plans")).toBeDefined();
  });

  it("marks the active segment with aria-pressed", () => {
    setup({ viewMode: "plans" });

    expect(
      screen.getByRole("button", { name: /Plans/ }).getAttribute("aria-pressed"),
    ).toBe("true");
    expect(
      screen
        .getByRole("button", { name: /Collections/ })
        .getAttribute("aria-pressed"),
    ).toBe("false");
  });

  it("fires onChange with the segment's mode", () => {
    const onChange = mock(() => {});
    setup({ onChange, viewMode: "collections" });

    fireEvent.click(screen.getByRole("button", { name: /Plans/ }));

    expect(onChange).toHaveBeenCalledWith("plans");
  });

  it("does not fire onChange when plans is disabled", () => {
    const onChange = mock(() => {});
    setup({ onChange, plansDisabled: true });

    fireEvent.click(screen.getByRole("button", { name: /Plans/ }));

    expect(onChange).not.toHaveBeenCalled();
  });

  it("shows a loading state on the plans count while plans load", () => {
    setup({ plansLoading: true, plansCount: 0 });

    expect(screen.getByText(/loading/i)).toBeDefined();
  });
});
