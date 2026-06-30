/**
 * Sentinel test: verifies that i18n keys used by DeeplinkModal render correctly
 * inside a real NextIntlClientProvider (no next-intl module mock).
 */
import { describe, expect, it, mock } from "bun:test";
import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import DeeplinkModal from "@/components/plans/DeeplinkModal";
import type { DeeplinkModalState } from "@/hooks/use-deeplink-modal";

const SENTINEL_CLOSE = "SENTINEL_CLOSE_ARIA";
const SENTINEL_COPY = "SENTINEL_COPY_TEXT";
const SENTINEL_OPEN = "SENTINEL_OPEN_TEXT";
const SENTINEL_DOWNLOAD = "SENTINEL_DOWNLOAD_PNG";
const SENTINEL_CREATE = "SENTINEL_CREATE_BRANCH";
const SENTINEL_ANALYTICS = "SENTINEL_VIEW_ANALYTICS";
const SENTINEL_URL_LABEL = "SENTINEL_URL_LABEL";

const messages = {
  plans: {
    deeplinkModal: {
      closeAriaLabel: SENTINEL_CLOSE,
      copy: SENTINEL_COPY,
      copied: "Copied!",
      open: SENTINEL_OPEN,
      downloadPng: SENTINEL_DOWNLOAD,
      createBranchLink: SENTINEL_CREATE,
      creating: "Creating...",
      branchUrlHeading: "Branch URL",
      viewAnalytics: SENTINEL_ANALYTICS,
    },
  },
};

function makeState(overrides: Partial<DeeplinkModalState> = {}): DeeplinkModalState {
  return {
    qrSvg: "",
    branchUrl: "",
    branchError: "",
    creating: false,
    copied: false,
    copiedPrimary: false,
    copyPrimaryUrl: mock(async () => {}),
    copyBranchUrl: mock(async () => {}),
    downloadPng: mock(() => {}),
    handleCreateBranchLink: mock(async () => {}),
    ...overrides,
  };
}

function setup(overrides: Partial<DeeplinkModalState> = {}) {
  const state = makeState(overrides);
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <DeeplinkModal
        primaryUrl="https://example.com"
        urlLabel={SENTINEL_URL_LABEL}
        header={<div>Header</div>}
        state={state}
        qrContainerRef={{ current: null }}
        onClose={mock(() => {})}
      />
    </NextIntlClientProvider>
  );
  return state;
}

describe("DeeplinkModal i18n sentinel", () => {
  it("renders the close button with translated aria-label", () => {
    setup();
    const closeBtn = screen.getByRole("button", { name: SENTINEL_CLOSE });
    expect(closeBtn).toBeDefined();
  });

  it("renders the translated Copy button", () => {
    setup();
    const copyBtns = screen.getAllByRole("button", { name: SENTINEL_COPY });
    expect(copyBtns.length).toBeGreaterThan(0);
  });

  it("renders the translated Open link", () => {
    setup();
    const openLink = screen.getByRole("link", { name: SENTINEL_OPEN });
    expect(openLink).toBeDefined();
  });

  it("renders the translated Download PNG button", () => {
    setup();
    const dlBtn = screen.getByRole("button", { name: SENTINEL_DOWNLOAD });
    expect(dlBtn).toBeDefined();
  });

  it("renders the translated Create Branch Link button", () => {
    setup();
    const createBtn = screen.getByRole("button", { name: SENTINEL_CREATE });
    expect(createBtn).toBeDefined();
  });

  it("renders the translated View Analytics link", () => {
    setup();
    const analyticsLink = screen.getByRole("link", { name: SENTINEL_ANALYTICS });
    expect(analyticsLink).toBeDefined();
  });
});
