import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { ThemeProvider } from "next-themes";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

let mockPathname = "/";
mock.module("next/navigation", () => ({
  usePathname: () => mockPathname,
  // useRouter is required by LanguageSwitcher → use-locale-preference; stub it
  // so the Navigation test does not need the App Router to be mounted.
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {} }),
}));

import Navigation from "@/components/Navigation";
import type { AuthUser } from "@/lib/auth-user";

const navMessages = {
  nav: {
    deeplinks: "Deeplinks",
    planCollections: "Plan Collections",
    planCollectionsShort: "Plans",
    // Sentinel: distinct from any English UI string so assertions only pass
    // if t() is actually wired through the catalog, not hardcoded.
    tutorials: "SENTINEL_TUTORIALS",
    apiDocs: "API Docs",
    apiDocsShort: "API",
    deeplinkBuilder: "DeepLink Builder",
    prayerBuilder: "Prayer Builder",
    audioBible: "Audio Bible",
    deeplinkInventory: "Deeplink Inventory",
    customQr: "Custom QR",
    sectionDeeplinks: "Deeplinks",
    tagline: "YouVersion growth",
    fallbackUser: "YouVersion teammate",
    logout: "Logout",
    openMenu: "SENTINEL_OPEN_MENU",
    closeMenu: "SENTINEL_CLOSE_MENU",
    mainNav: "Main navigation",
    account: "Account menu",
  },
  // ThemeToggle uses the theme namespace
  theme: {
    label: "Theme",
    light: "Light",
    dark: "Dark",
    system: "System",
  },
  // LanguageSwitcher uses the common namespace
  common: {
    language: "Language",
  },
};

function makeQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function renderNav(ui: React.ReactElement) {
  // QueryClientProvider: LanguageSwitcher → useLocalePreference uses @tanstack/react-query
  // ThemeProvider: ThemeToggle uses next-themes useTheme()
  const queryClient = makeQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
        <NextIntlClientProvider locale="en" messages={navMessages}>{ui}</NextIntlClientProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  );
}

const user: AuthUser = {
  uid: "u1",
  email: "dan@youversion.com",
  displayName: "Dan Luk",
  photoURL: null,
};

function openDrawer() {
  fireEvent.click(
    screen.getByRole("button", { name: "SENTINEL_OPEN_MENU" }),
  );
}

describe("Navigation mobile drawer", () => {
  // We deliberately do NOT mock.module("@/providers/AuthProvider"): bun applies
  // module mocks process-wide, so a mocked signOutUser leaked into
  // AuthProvider.test.tsx and made its assertion flaky depending on file order.
  // Instead we let the real signOutUser run and capture the form it creates by
  // intercepting document.createElement and stubbing submit() on that exact
  // instance, so happy-dom never actually navigates.
  const originalCreateElement = document.createElement;
  let createdForms: HTMLFormElement[] = [];

  beforeEach(() => {
    mockPathname = "/";
    mock.clearAllMocks();
    createdForms = [];
    document.createElement = function (
      this: Document,
      tagName: string,
      options?: ElementCreationOptions,
    ) {
      const element = originalCreateElement.call(this, tagName, options);
      if (String(tagName).toLowerCase() === "form") {
        (element as HTMLFormElement).submit = () => {};
        createdForms.push(element as HTMLFormElement);
      }
      return element;
    } as typeof document.createElement;
  });

  afterEach(() => {
    document.createElement = originalCreateElement;
    document.body.style.overflow = "";
    document.body.querySelectorAll("form").forEach((form) => form.remove());
  });

  it("keeps the drawer closed on initial render", () => {
    renderNav(<Navigation user={user} />);

    expect(screen.queryByRole("dialog")).toBeNull();
    // aria-label must come from the catalog — sentinel proves t() is wired,
    // not hardcoded English. If the component bypasses t() this will fail.
    const toggle = screen.getByRole("button", { name: "SENTINEL_OPEN_MENU" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.getAttribute("aria-label")).toBe("SENTINEL_OPEN_MENU");
  });

  it("opens the drawer with the full destination tree when toggled", () => {
    renderNav(<Navigation user={user} />);

    openDrawer();

    const dialog = screen.getByRole("dialog");
    const drawer = within(dialog);
    expect(drawer.getByText("DeepLink Builder")).toBeDefined();
    expect(drawer.getByText("Prayer Builder")).toBeDefined();
    expect(drawer.getByText("Audio Bible")).toBeDefined();
    expect(drawer.getByText("Deeplink Inventory")).toBeDefined();
    expect(drawer.getByText("Custom QR")).toBeDefined();
    expect(drawer.getByText("Plan Collections")).toBeDefined();
    expect(drawer.getByText("API Docs")).toBeDefined();
    // Sentinel: only passes if t("nav.tutorials") routes through the catalog
    expect(drawer.getByText("SENTINEL_TUTORIALS")).toBeDefined();

    const toggle = screen.getByRole("button", { name: "SENTINEL_OPEN_MENU" });
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
  });

  it("closes the drawer when Escape is pressed", () => {
    renderNav(<Navigation user={user} />);
    openDrawer();
    expect(screen.getByRole("dialog")).toBeDefined();

    fireEvent.keyDown(document.body, { key: "Escape" });

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes the drawer when a destination is chosen", () => {
    renderNav(<Navigation user={user} />);
    openDrawer();

    fireEvent.click(
      within(screen.getByRole("dialog")).getByText("Prayer Builder"),
    );

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes the drawer when the scrim is clicked", () => {
    renderNav(<Navigation user={user} />);
    openDrawer();

    fireEvent.click(screen.getByTestId("nav-drawer-scrim"));

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("locks body scroll while the drawer is open and restores it on close", () => {
    renderNav(<Navigation user={user} />);

    openDrawer();
    expect(document.body.style.overflow).toBe("hidden");

    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(document.body.style.overflow).toBe("");
  });

  it("signs the user out via a POST form from the drawer", () => {
    renderNav(<Navigation user={user} />);
    openDrawer();

    fireEvent.click(within(screen.getByRole("dialog")).getByText("Logout"));

    expect(createdForms).toHaveLength(1);
    expect(createdForms[0].method.toLowerCase()).toBe("post");
    expect(createdForms[0].getAttribute("action")).toContain(
      "/api/auth/signout",
    );
  });
});
