import { describe, expect, it } from "bun:test";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { ThemeProvider } from "next-themes";
import { ThemeToggle } from "./ThemeToggle";

const messages = {
  theme: {
    label: "Theme",
    light: "Light",
    dark: "Dark",
    system: "System",
  },
};

async function renderToggle() {
  let result: ReturnType<typeof render> | undefined;
  await act(async () => {
    result = render(
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
        <NextIntlClientProvider locale="en" messages={messages}>
          <ThemeToggle />
        </NextIntlClientProvider>
      </ThemeProvider>,
    );
  });
  return result as ReturnType<typeof render>;
}

describe("ThemeToggle", () => {
  it("renders all three theme options after mount", async () => {
    await renderToggle();
    expect(screen.getByRole("button", { name: "Light" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Dark" })).toBeDefined();
    expect(screen.getByRole("button", { name: "System" })).toBeDefined();
  });

  it("has accessible group label from the theme.label catalog key", async () => {
    await renderToggle();
    const group = screen.getByRole("group");
    expect(group.getAttribute("aria-label")).toBe("Theme");
  });

  it("marks the active theme button with aria-pressed=true", async () => {
    await renderToggle();
    const darkButton = screen.getByRole("button", { name: "Dark" });
    fireEvent.click(darkButton);
    expect(darkButton.getAttribute("aria-pressed")).toBe("true");
  });
});
