import { describe, expect, it, mock } from "bun:test";
import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

// Stub narrow seams that LoginContent relies on before importing the component.
// These are not exercised for real by other test files, so mock.module() is safe here.
// We do NOT mock next-intl — the real provider must prove the catalog path is wired.
mock.module("@/providers/AuthProvider", () => ({
  useAuth: () => ({ user: null, loading: false }),
}));

mock.module("next/navigation", () => ({
  useSearchParams: () => ({ get: () => null }),
  useRouter: () => ({ push: () => {} }),
}));

// Import after mocks are registered so the component picks up the stubs.
const { default: LoginPage } = await import("./page");

// Sentinel fixture: values deliberately differ from English so an assertion
// only passes if t() is wired through the provider, not hardcoded.
// Keys marked SENTINEL_* are intentionally distinct from any English literal.
const messages = {
  login: {
    loadingKicker: "YouVersion growth tools",
    welcomeHeading: "Welcome to Wayfinder.",
    welcomeLead: "Launch-ready deeplinks, plan discovery, and prayer workflows in one place.",
    loadingHeading: "Loading your workspace",
    loadingBody: "Verifying your YouVersion session.",
    kicker: "Wayfinder by YouVersion",
    // Sentinel: distinct from English so assertion proves t() routes through catalog.
    heading: "SENTINEL_HEADING",
    lead: "Wayfinder gives internal teams a consistent place to generate Branch links, package prayer experiences, and inspect plan collections across languages.",
    pillBranch: "Branch creation",
    pillQr: "QR exports",
    pillPlans: "Plan browsing",
    statDirectLabel: "Direct",
    statDirectValue: "Links",
    statDirectCopy: "From campaign idea to shareable destination.",
    statGlobalLabel: "Global",
    statGlobalValue: "Plans",
    statGlobalCopy: "Collections and languages in one searchable flow.",
    statReadyLabel: "Ready",
    statReadyValue: "Prayer",
    statReadyCopy: "Author once, validate length, then ship cleanly.",
    eyebrow: "Internal access",
    // Sentinel: distinct from English so assertion proves t() routes through catalog.
    signInHeading: "SENTINEL_SIGN_IN_HEADING",
    // accountHelp uses rich text: the <domains></domains> tag is rendered by the
    // domains() callback below. The sentinel prefix proves t.rich() is wired;
    // the @youversion.com text in the rendered span proves the callback fires.
    accountHelp: "SENTINEL_ACCOUNT <domains></domains>",
    // Sentinel: distinct from English so assertion proves t() routes through catalog.
    featureTruthTitle: "SENTINEL_FEATURE_TRUTH",
    featureTruthBody: "The redesigned workspace keeps link generation, prayer authoring, and plan discovery in a single system.",
    featureSpeedTitle: "Built for campaign speed",
    featureSpeedBody: "Generate outputs you can immediately copy, preview, or send into downstream tools.",
    unauthorized: "Your account is not authorized to use this application.",
    // Sentinel: distinct from any English literal so the assertion proves t() is
    // routing through the catalog rather than returning a hardcoded string.
    signInButton: "SENTINEL_SIGNIN",
    signingIn: "Signing in...",
    secureAccess: "SENTINEL_SECURE_ACCESS",
    proverbs: "Wayfinder is inspired by Proverbs 3:6: a clearer path to content.",
  },
};

function renderLogin() {
  return render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <LoginPage />
    </NextIntlClientProvider>,
  );
}

describe("LoginPage i18n", () => {
  it("renders the localized sign-in button from the catalog (sentinel)", () => {
    renderLogin();
    expect(screen.getByText("SENTINEL_SIGNIN")).toBeDefined();
  });

  it("renders the secure access footer text from the catalog (sentinel)", () => {
    renderLogin();
    expect(screen.getByText("SENTINEL_SECURE_ACCESS")).toBeDefined();
  });

  it("renders the page heading from the catalog (sentinel)", () => {
    renderLogin();
    expect(screen.getByText("SENTINEL_HEADING")).toBeDefined();
  });

  it("renders the sign-in workspace heading from the catalog (sentinel)", () => {
    renderLogin();
    expect(screen.getByText("SENTINEL_SIGN_IN_HEADING")).toBeDefined();
  });

  it("renders the accountHelp rich text with sentinel prefix and domains span", () => {
    renderLogin();
    // The sentinel prefix proves t.rich("accountHelp") is routed through the catalog.
    // Using getAllByText because the sentinel text appears as a text node inside the <p>.
    const domainSpan = screen.getByText("@youversion.com, @uversion.com, @life.church");
    expect(domainSpan).toBeDefined();
    // The span rendered by the domains() callback must sit inside the accountHelp <p>.
    const paragraph = domainSpan.closest("p");
    expect(paragraph?.textContent).toContain("SENTINEL_ACCOUNT");
    expect(paragraph?.textContent).toContain("@youversion.com, @uversion.com, @life.church");
  });

  it("renders the feature card titles from the catalog (sentinel)", () => {
    renderLogin();
    expect(screen.getByText("SENTINEL_FEATURE_TRUTH")).toBeDefined();
    expect(screen.getByText("Built for campaign speed")).toBeDefined();
  });
});
