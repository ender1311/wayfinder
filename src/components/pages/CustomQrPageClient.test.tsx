import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

// CustomQrPageClient has no non-next-intl seams that require mocking:
// it uses only React state, the fetch API (not called in render), and
// QR generation (only triggered when url changes). No stores or routers.
import CustomQrPageClient from "./CustomQrPageClient";

// SENTINEL values prove the catalog path is wired — an assertion equal to
// the English string would pass even if t() were not called.
const messages = {
  qr: {
    heroEyebrow: "Custom QR Code",
    heroTitle: "SENTINEL_QR",
    heroDescription:
      "Generate a tracked Branch link and QR code for any URL. Optionally route iOS and Android users to different destinations.",
    destinationEyebrow: "Destination",
    destinationHeading: "SENTINEL_DESTINATION",
    destinationDescription:
      "The main URL is where all users land by default. Optionally override routing for iOS and Android.",
    mainUrlLabel: "Main URL *",
    mainUrlTooltip:
      "All users land here by default. Desktop users always use this URL even when iOS or Android overrides are set. Must be HTTPS.",
    mainUrlSubtle:
      "Desktop users and any platform without a specific override land here.",
    iosUrlLabel: "iOS URL",
    optional: "(optional)",
    iosUrlTooltip:
      "iPhone and iPad users are routed here instead of the main URL. Useful for App Store links or iOS deep links.",
    iosUrlSubtle: "iPhone and iPad users land here instead.",
    androidUrlLabel: "Android URL",
    androidUrlTooltip:
      "Android users are routed here instead of the main URL. Useful for Play Store links or Android deep links.",
    androidUrlSubtle: "Android users land here instead.",
    attributionEyebrow: "Attribution",
    attributionHeading: "Branch tracking",
    attributionDescription:
      "Campaign is required for analytics. Channel helps filter by traffic source.",
    campaignLabel: "Campaign *",
    campaignTooltip:
      "Required for Branch analytics. Appears as the campaign name in the Branch dashboard. Use a consistent format like YYYY-MM-description.",
    campaignPlaceholder: "e.g., 2026-easter-custom",
    channelLabel: "Channel",
    channelTooltip:
      "Identifies the traffic source in Branch analytics (e.g. social, email, print). Helps filter your links by delivery method.",
    channelPlaceholder: "e.g., social, email, print",
    outputEyebrow: "Output",
    outputHeading: "QR & Link",
    outputTooltip:
      "The QR code previews your main URL instantly. After generating a Branch link, the QR updates to encode the tracked short link — that's the version to share or print.",
    chipBranchLink: "Branch link",
    chipPreviewOnly: "Preview only",
    qrCodeLabel: "QR Code",
    qrDescriptionBranch:
      "Encodes your Branch short link. Platform routing is active — iOS and Android users land at their respective URLs.",
    qrDescriptionPreview:
      "Encodes your <strong>main URL only</strong> — no platform routing. Generate a Branch link below to get the tracked QR.",
    downloadPng: "Download PNG",
    generateBranchButton: "Generate Branch Link",
    creatingButton: "Creating...",
    validationBothMissing:
      "Enter a main URL (https://) and campaign to continue.",
    validationMissingUrl: "Enter a main URL starting with https:// to continue.",
    validationMissingCampaign: "Enter a campaign name to continue.",
    copyButton: "Copy",
    copiedButton: "Copied!",
    openButton: "Open",
    branchUrlLabel: "Branch URL",
    viewAnalytics: "View Analytics",
  },
};

function renderWithProvider() {
  return render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <CustomQrPageClient />
    </NextIntlClientProvider>,
  );
}

describe("CustomQrPageClient i18n", () => {
  it("renders the localized hero title from the catalog (sentinel proves wiring)", () => {
    renderWithProvider();
    // SENTINEL_QR is only present if t("heroTitle") is used;
    // a hardcoded English string would not match.
    expect(screen.getByText("SENTINEL_QR")).toBeDefined();
  });

  it("renders the destination section heading from the catalog", () => {
    renderWithProvider();
    expect(screen.getByText("SENTINEL_DESTINATION")).toBeDefined();
  });

  it("renders the main URL field label from the catalog", () => {
    renderWithProvider();
    // The label contains "Main URL *" plus an InfoTooltip — use getAllByText with partial match
    const label = screen.getAllByText((_, el) =>
      el?.tagName === "LABEL" && (el.textContent ?? "").includes(messages.qr.mainUrlLabel),
    );
    expect(label.length).toBeGreaterThan(0);
  });

  it("renders the Generate Branch Link button from the catalog", () => {
    renderWithProvider();
    const buttons = screen
      .getAllByRole("button")
      .filter((el) => el.textContent?.trim() === messages.qr.generateBranchButton);
    expect(buttons.length).toBeGreaterThan(0);
  });

  it("renders the Download PNG button from the catalog", () => {
    renderWithProvider();
    const buttons = screen
      .getAllByRole("button")
      .filter((el) => el.textContent?.trim() === messages.qr.downloadPng);
    expect(buttons.length).toBeGreaterThan(0);
  });

  it("renders the Attribution eyebrow from the catalog", () => {
    renderWithProvider();
    expect(screen.getByText(messages.qr.attributionEyebrow)).toBeDefined();
  });

  it("renders the View Analytics link from the catalog", () => {
    renderWithProvider();
    const links = screen
      .getAllByRole("link")
      .filter((el) => el.textContent?.trim() === messages.qr.viewAnalytics);
    expect(links.length).toBeGreaterThan(0);
  });

  it("renders the validation message for missing URL when url is empty", () => {
    renderWithProvider();
    // With no URL and no campaign, the combined message shows
    expect(screen.getByText(messages.qr.validationBothMissing)).toBeDefined();
  });
});
