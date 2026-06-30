import { describe, expect, it, mock } from "bun:test";
import { render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

// Mock narrow seams: useUserVersions depends on Firestore and React Query.
// DeeplinkEntryRow and DeeplinkBuilderPanel are real children — not mocked.
mock.module("@/hooks/use-user-versions", () => ({
  useUserVersions: (_initial: unknown) => ({
    versions: [],
    isLoading: false,
    addVersion: async () => {},
    updateVersion: async () => {},
    deleteVersion: async () => {},
    fetchVersionInfo: async () => ({ valid: false }),
  }),
}));

import InventoryPageClient from "./InventoryPageClient";

// SENTINEL values prove catalog paths are wired — assertions equal to the
// English text would pass even if t() were not called.
const messages = {
  inventory: {
    heading: "SENTINEL_INVENTORY",
    eyebrow: "Deeplink inventory",
    description: "Browse all {count} YouVersion deeplinks. Select one to build a tracked link.",
    searchLabel: "Search",
    searchTooltip: "Search by destination name, description, or URL pattern. Matching categories expand automatically.",
    searchPlaceholder: "Search deeplinks...",
    searchAriaLabel: "Search deeplinks",
    emptySearch: "No deeplinks match your search.",
    emptySelectionLine1: "Select a deeplink from the left to build a tracked link.",
    emptySelectionTooltip: "Each deeplink entry has pre-filled URL parameters. The builder lets you add a campaign name, UTM values, and generate a Branch short link or download a QR code.",
    emptySelectionLine2: "The builder handles campaign attribution automatically.",
    selectPlaceholder: "— select —",
    urlPatternLabel: "URL Pattern",
    copyPattern: "Copy Pattern",
    copiedPattern: "Copied!",
    channelLabel: "Channel",
    optionalParams: "Optional parameters ({count})",
    resolvedUrlLabel: "Resolved URL",
    copyUrl: "Copy URL",
    copiedUrl: "Copied!",
    createBranchLink: "Create Branch Link",
    creatingBranchLink: "Creating...",
    branchLinkLabel: "Branch Link",
    downloadQr: "Download QR",
    warningAriaLabel: "Warning",
    referenceBadge: "Reference",
    sourceLabels: {
      push: "Push",
      inApp: "In-App",
      email: "Email",
      social: "Social",
      blog: "Blog",
    },
    // categories sentinel — proves t(`categories.scripture`) is called in the
    // accordion header instead of rendering the raw category string "Scripture"
    categories: {
      scripture: "SENTINEL_SCRIPTURE_CATEGORY",
      readingPlans: "Reading Plans",
      prayer: "Prayer",
      storiesGuidedScripture: "Stories & Guided Scripture",
      giving: "Giving",
      socialCommunity: "Social & Community",
      contentDiscovery: "Content & Discovery",
      organizationsChurches: "Organizations & Churches",
      settingsAccount: "Settings & Account",
      bafk: "BAFK",
      bal: "BAL",
      transactionalAutomation: "Transactional / Automation",
    },
    // entries sentinel — proves t(`entries.scripture-bible-reader.label`) is called
    entries: {
      "scripture-bible-reader": {
        label: "SENTINEL_BIBLE_READER_LABEL",
        description: "Open a specific Bible passage in the reader.",
        notes: "USFM can be a single verse (JHN.1.1), range (JHN.1.1-5), or chapter (JHN.1).",
        params: {
          version_id: { label: "Bible Version ID", placeholder: "e.g. 1" },
          USFM: { label: "Scripture Passage" },
        },
      },
    },
  },
};

describe("InventoryPageClient i18n", () => {
  it("renders the localized heading sentinel from the inventory catalog", () => {
    const { getByText } = render(
      <NextIntlClientProvider locale="en" messages={messages}>
        <InventoryPageClient />
      </NextIntlClientProvider>,
    );
    expect(getByText("SENTINEL_INVENTORY")).toBeDefined();
  });

  it("renders the localized category name sentinel from inventory.categories.*", () => {
    const { getByText } = render(
      <NextIntlClientProvider locale="en" messages={messages}>
        <InventoryPageClient />
      </NextIntlClientProvider>,
    );
    // "Scripture" accordion header must show the sentinel, not the raw string
    expect(getByText("SENTINEL_SCRIPTURE_CATEGORY")).toBeDefined();
  });
});
