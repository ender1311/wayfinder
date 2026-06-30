import { describe, expect, it, mock } from "bun:test";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import VersionManager from "@/components/VersionManager";
import type { Version } from "@/types/version";

const noop = async () => {};
const noopInfo = async () => ({ valid: true });

// SENTINEL values — if t() is called, these appear; hardcoded English would not.
const SENTINEL_MANAGE = "SENTINEL_MANAGE_MY_VERSIONS";
const SENTINEL_EMPTY = "SENTINEL_NO_VERSIONS";
const SENTINEL_EDIT = "SENTINEL_EDIT";
const SENTINEL_DELETE = "SENTINEL_DELETE";
const SENTINEL_ADD = "SENTINEL_ADD_VERSION";

const versionsMessages = {
  manageHeading: SENTINEL_MANAGE,
  emptyState: SENTINEL_EMPTY,
  edit: SENTINEL_EDIT,
  delete: SENTINEL_DELETE,
  deleting: "...",
  addVersion: SENTINEL_ADD,
  modal: {
    editHeading: "Edit Version",
    addHeading: "Add Version",
    versionIdLabel: "Version ID",
    displayNameLabel: "Display Name",
    displayNamePlaceholder: "e.g., NIV",
    versionIdPlaceholder: "e.g., 111",
    versionIdHint: "The bible.com version ID",
    saving: "Saving...",
    adding: "Adding...",
    errorNameRequired: "Display name is required",
    errorIdRequired: "Version ID is required",
    errorInvalidId: "Invalid version ID",
    errorFailedSave: "Failed to save version",
    errorFailedAdd: "Failed to add version",
  },
};

function renderManager(overrides: Partial<{
  versions: Version[];
  deleteVersion: (id: string) => Promise<void>;
}> = {}) {
  const props = {
    versions: overrides.versions ?? [],
    addVersion: mock(noop),
    updateVersion: mock(noop),
    deleteVersion: overrides.deleteVersion ?? mock(noop),
    fetchVersionInfo: mock(noopInfo),
  };
  render(
    <NextIntlClientProvider locale="en" messages={{ versions: versionsMessages }}>
      <VersionManager {...props} />
    </NextIntlClientProvider>
  );
  return props;
}

describe("VersionManager", () => {
  it("SENTINEL: toggle button renders manageHeading from catalog", () => {
    renderManager({ versions: [{ id: "1", name: "NIV" } as Version] });
    // SENTINEL_MANAGE only appears if t('manageHeading') is called — English
    // hardcode would produce "Manage My Versions" which does NOT match.
    expect(screen.getByText(SENTINEL_MANAGE)).toBeDefined();
  });

  it("keeps the version list collapsed until the toggle is clicked", () => {
    renderManager({
      versions: [{ id: "1", name: "NIV" } as Version],
    });

    expect(screen.queryByText(SENTINEL_ADD)).toBeNull();

    fireEvent.click(screen.getByText(SENTINEL_MANAGE));

    expect(screen.getByText(SENTINEL_ADD)).toBeDefined();
  });

  it("shows the empty state when there are no versions", () => {
    renderManager({ versions: [] });

    fireEvent.click(screen.getByText(SENTINEL_MANAGE));

    expect(screen.getByText(SENTINEL_EMPTY)).toBeDefined();
  });

  it("renders versions sorted alphabetically by name", () => {
    renderManager({
      versions: [
        { id: "10", name: "NLT" } as Version,
        { id: "20", name: "ESV" } as Version,
        { id: "30", name: "KJV" } as Version,
      ],
    });

    fireEvent.click(screen.getByText(SENTINEL_MANAGE));

    const items = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(items[0]).toContain("ESV");
    expect(items[1]).toContain("KJV");
    expect(items[2]).toContain("NLT");
  });

  it("invokes deleteVersion with the version id when Delete is clicked", async () => {
    const deleteVersion = mock(noop);
    renderManager({
      versions: [{ id: "42", name: "NIV" } as Version],
      deleteVersion,
    });

    fireEvent.click(screen.getByText(SENTINEL_MANAGE));
    fireEvent.click(screen.getByText(SENTINEL_DELETE));

    await waitFor(() => {
      expect(deleteVersion).toHaveBeenCalledTimes(1);
    });
    expect(deleteVersion).toHaveBeenCalledWith("42");
  });
});
