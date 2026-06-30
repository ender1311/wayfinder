import { describe, expect, it, mock } from "bun:test";
import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

mock.module("@/hooks/use-save-user-link", () => ({
  useSaveUserLink: () => ({ mutateAsync: async () => {} }),
}));

import PrayerBuilderPageClient from "@/components/pages/PrayerBuilderPageClient";
import type { AuthUser } from "@/lib/auth-user";

const user: AuthUser = {
  uid: "user-1",
  email: "test@youversion.com",
  displayName: "Test User",
  photoURL: null,
};

// Minimal messages covering every key the component reads.
// SENTINEL values prove the catalog path is wired — an assertion equal to the
// English string would pass even if t() were not called.
const messages = {
  prayer: {
    heroEyebrow: "Prayer builder",
    heroTitle: "SENTINEL_PRAYER_HEADING",
    heroDescription: "Compose a prayer, set tracking context, then export a deeplink or Branch short link ready for Beacon, email, or in-app delivery.",
    tabSinglePrayer: "Single Prayer",
    tabSinglePrayerTooltip: "Build one prayer deeplink at a time. Fill in the title, body, and UTM fields, then copy the deeplink or create a Branch short link.",
    tabMultiLanguageImport: "Multi-Language Import",
    contentEyebrow: "Prayer content",
    contentHeading: "Write the experience",
    languageLabel: "Language",
    languageTooltip: "Sets the language context for your workflow only — the generated deeplink URL is language-agnostic. Use Multi-Language Import to batch-generate links for multiple locales.",
    languageHelper: "This field is for your workflow. The generated URL is for one language entry at a time.",
    titleLabel: "Prayer Title",
    titleTooltip: "Appears prominently in the YouVersion app prayer card. Limited to 50 characters to fit the card layout — keep it short and meaningful.",
    titlePlaceholder: "Prayer title",
    bodyLabel: "Prayer Body (Rich Text Editor)",
    bodyTooltip: "HTML formatting is stripped to clean paragraph text before encoding into the deeplink. Bold, italic, and lists are removed — only the text content is used.",
    bodyAriaLabel: "Prayer body rich text editor",
    bodyHelper: "Formatted text is converted into clean paragraphs for the prayer deeplink.",
    toolbarBold: "Bold",
    toolbarItalic: "Italic",
    toolbarUnderline: "Underline",
    toolbarBullets: "Bullets",
    toolbarNumbers: "Numbers",
    toolbarClearFormat: "Clear Format",
    trackingEyebrow: "Tracking params",
    trackingHeading: "Keep attribution clean",
    utmMediumLabel: "UTM Medium",
    utmMediumTooltip: "Maps to Branch's feature field. Use push for push notifications, email for email campaigns, in-app for in-app messages.",
    utmSourceLabel: "UTM Source",
    utmSourceTooltip: "Maps to Branch's channel field. Use Push for push notifications, Email for email. This is the platform or tool delivering the prayer.",
    utmCampaignLabel: "UTM Campaign",
    utmCampaignTooltip: "Maps to Branch's campaign field. Use the YYYY-MM-description format for consistent analytics filtering.",
    deeplinkLengthLabel: "Deeplink length:",
    deeplinkLengthUnit: "characters",
    beaconLimitExceeded: "This exceeds Beacon's 255-character deeplink limit. Create and use a Branch short link below.",
    beaconLimitOk: "This deeplink is within a 255-character storage limit.",
    deeplinkLengthTooltip: "Beacon (YouVersion's push notification system) has a 255-character deeplink limit. If your deeplink exceeds this, create a Branch short link below — it's much shorter and works everywhere.",
    copyDeeplinkButton: "Copy Deeplink",
    copiedButton: "Copied",
    openDeeplinkButton: "Open Deeplink",
    createBranchButton: "Create Branch Short Link",
    creatingBranchButton: "Creating Branch Link...",
    resetSampleButton: "Reset Sample",
    encodedDeeplinkLabel: "Encoded Deeplink",
    branchShortLinkLabel: "Branch Short Link",
    branchShortLinkTooltip: "A short Branch URL (e.g. wayfinder.sc.link/abc) that wraps your deeplink. Recommended when the deeplink exceeds 255 characters — required for Beacon compatibility.",
    branchRecommendedChip: "{length} chars · Recommended for Beacon",
    branchShortLinkPlaceholder: "Create a Branch short link to fit 255-char deeplink limits.",
    copyBranchLinkButton: "Copy Branch Link",
    openBranchLinkButton: "Open Branch Link",
    viewBranchAnalytics: "View Branch Analytics",
    previewEyebrow: "Live preview",
    previewHeading: "See the final presentation",
    previewAddPrayer: "Add Prayer",
    previewSave: "Save",
    previewTitlePlaceholder: "Prayer title",
    previewBodyPlaceholder: "Prayer text will appear here.",
    previewPrivacyNotice: "Your prayer is private, until you choose to share it.",
    referenceEyebrow: "Generated input",
    referenceHeading: "Reference payload",
    referenceLanguageLabel: "Language:",
    referenceTitleLabel: "Title:",
    referenceBodyLabel: "Body:",
  },
};

function getEditor(): HTMLDivElement {
  return screen.getByLabelText(
    messages.prayer.bodyAriaLabel,
  ) as HTMLDivElement;
}

function renderWithProvider() {
  return render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <PrayerBuilderPageClient user={user} />
    </NextIntlClientProvider>,
  );
}

describe("PrayerBuilderPageClient i18n", () => {
  it("renders the localized hero title from the catalog (sentinel proves wiring)", () => {
    const { getByText } = renderWithProvider();
    // SENTINEL_PRAYER_HEADING is only present if t("heroTitle") is used;
    // hardcoded English would not match.
    expect(getByText("SENTINEL_PRAYER_HEADING")).toBeDefined();
  });

  it("renders the Single Prayer tab label from the catalog", () => {
    const { getByText } = renderWithProvider();
    expect(getByText(messages.prayer.tabSinglePrayer)).toBeDefined();
  });

  it("renders the Multi-Language Import tab label from the catalog", () => {
    const { getByText } = renderWithProvider();
    expect(getByText(messages.prayer.tabMultiLanguageImport)).toBeDefined();
  });
});

describe("PrayerBuilderPageClient tab behaviour", () => {
  it("preserves edited prayer body when switching tabs away and back", () => {
    renderWithProvider();

    const editor = getEditor();
    editor.innerHTML = "<p>My edited prayer</p>";
    fireEvent.input(editor);

    fireEvent.click(screen.getByText(messages.prayer.tabMultiLanguageImport));
    fireEvent.click(screen.getByText(messages.prayer.tabSinglePrayer));

    expect(getEditor().innerHTML).toContain("My edited prayer");
  });
});
