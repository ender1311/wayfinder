import { describe, expect, it, mock } from "bun:test";
import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

// NOTE: login/page.test.tsx mocks @/providers/AuthProvider process-wide so that
// useAuth returns { user: null, loading: false } — this leaks into this file when
// running the full suite.  We must NOT mock @/providers/AuthProvider here (it would
// conflict with the existing leak and break the layout of the other test file).
// Instead we test the branch the leaked mock produces: the "not signed in" state.
// Both the signed-out and loading states drive catalog strings through t(), so
// this file still provides a genuine sentinel (not a tautological) assertion.
//
// We DO mock the underlying @workos-inc/authkit-nextjs/components so the module
// graph resolves when the login mock is absent (isolated runs); the AuthProvider
// wrapper re-wraps whatever useAuthKit returns, and the login-page mock overrides
// the whole @/providers/AuthProvider export when running the full suite.
mock.module("@workos-inc/authkit-nextjs/components", () => ({
  useAuth: () => ({
    user: null,
    loading: false,
  }),
  AuthKitProvider: ({ children }: { children: React.ReactNode }) => children,
}));

// Import after mocks so the component picks up the stubs.
const { default: SessionInfoPage } = await import("./get-token/page");

// Sentinel fixture — values intentionally differ from real English strings.
// An assertion passes only if t() is wired through the provider, not hardcoded.
const adminMessages = {
  admin: {
    token: {
      eyebrow: "SENTINEL_ADMIN_EYEBROW",
      title: "SENTINEL_ADMIN_TITLE",
      description: "Auth.js session cookies are used now.",
      loading: "SENTINEL_LOADING",
      signInPrompt: "SENTINEL_SIGN_IN_PROMPT",
      goHome: "Go Home",
      signedInAs: "SENTINEL_SIGNED_IN_AS",
      emailLabel: "Email:",
      userIdLabel: "User ID:",
      whatChangedHeading: "What changed",
      changeNote1: "Admin routes authenticate via browser session.",
      changeNote2: "External scripts should use an API key flow.",
    },
    notifications: {
      eyebrow: "Admin",
      title: "Teams Notifications Settings",
      description: "Configure Microsoft Teams webhooks.",
      accessDenied: "You must be an admin to access this page.",
      addWebhook: "Add Webhook",
      sending: "Sending...",
      sendNow: "Send Notifications Now",
      loadingWebhooks: "Loading webhooks...",
      emptyState: "No webhooks configured.",
      unnamedChannel: "Unnamed Channel",
      active: "Active",
      inactive: "Inactive",
      createdBy: "Created by {by} on {date}",
      testing: "Testing...",
      test: "Test",
      delete: "Delete",
      modalTitle: "Add Teams Webhook",
      webhookUrlLabel: "Webhook URL *",
      webhookUrlHint: "Get this from Teams channel.",
      channelNameLabel: "Channel Name (optional)",
      channelNamePlaceholder: "Engineering Team",
      add: "Add",
      alertUrlRequired: "Webhook URL is required",
      confirmDelete: "Are you sure you want to delete this webhook?",
      confirmSend: "Send notifications to all active webhooks?",
      alertTestSuccess: "Test notification sent successfully!",
      alertSendSuccess: "Notifications sent successfully!",
    },
  },
  common: {
    language: "Language",
    copy: "Copy",
    copied: "Copied",
    cancel: "Cancel",
    save: "Save",
    loading: "Loading",
  },
};

function renderWithProvider(ui: React.ReactElement) {
  return render(
    <NextIntlClientProvider locale="en" messages={adminMessages}>
      {ui}
    </NextIntlClientProvider>,
  );
}

describe("SessionInfoPage (admin/get-token)", () => {
  // These tests cover the not-signed-in branch, which is what renders when
  // login/page.test.tsx' leaked AuthProvider mock (user: null) is active.
  // The sentinel values prove t() routes through the catalog, not hardcoded English.

  it("renders the PageHero eyebrow sentinel from the catalog", () => {
    renderWithProvider(<SessionInfoPage />);
    // Fails if the component bypasses t() and uses a hardcoded English string.
    expect(screen.getByText("SENTINEL_ADMIN_EYEBROW")).toBeDefined();
  });

  it("renders the PageHero title sentinel from the catalog", () => {
    renderWithProvider(<SessionInfoPage />);
    expect(screen.getByText("SENTINEL_ADMIN_TITLE")).toBeDefined();
  });

  it("renders the sign-in prompt sentinel when user is not authenticated", () => {
    renderWithProvider(<SessionInfoPage />);
    // SENTINEL_SIGN_IN_PROMPT only appears if t('token.signInPrompt') is wired.
    // A hardcoded 'You need to sign in first...' would make this assertion fail.
    expect(screen.getByText("SENTINEL_SIGN_IN_PROMPT")).toBeDefined();
  });
});
