import { describe, expect, it, mock } from "bun:test";
import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { Toggle } from "./Toggle";

function setup(overrides: Partial<{ checked: boolean; onChange: () => void; label: string }> = {}) {
  const props = {
    checked: overrides.checked ?? false,
    onChange: overrides.onChange ?? mock(() => {}),
    label: overrides.label ?? "Enable feature",
  };
  render(
    <NextIntlClientProvider locale="en" messages={{}}>
      <Toggle {...props} />
    </NextIntlClientProvider>,
  );
  return props;
}

describe("Toggle", () => {
  it("renders a switch with the correct role", () => {
    setup();
    expect(screen.getByRole("switch")).toBeDefined();
  });

  it("reflects checked=false as aria-checked=false", () => {
    setup({ checked: false });
    expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("false");
  });

  it("reflects checked=true as aria-checked=true", () => {
    setup({ checked: true });
    expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("true");
  });

  it("has an accessible name via aria-label", () => {
    setup({ label: "Audio toggle" });
    expect(screen.getByRole("switch", { name: "Audio toggle" })).toBeDefined();
  });

  it("calls onChange when clicked", () => {
    const onChange = mock(() => {});
    setup({ onChange });
    fireEvent.click(screen.getByRole("switch"));
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
