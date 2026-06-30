import { describe, expect, it, mock } from "bun:test";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import CollectionModal, {
  type CollectionData,
} from "@/components/plans/CollectionModal";

const USER = "user-1";

// Collection-title sentinels — distinct from English so a raw-title passthrough
// would not accidentally satisfy the assertion.
const collectionSentinels: Record<string, { title: string }> = {
  prayer: { title: "SENTINEL_PRAYER_COLLECTION" },
  forgiveness: { title: "Forgiveness" },
  lenteaster: { title: "Lent/Easter" },
  christmas: { title: "Christmas" },
  love: { title: "Love" },
  healing: { title: "Healing" },
  fear: { title: "Fear" },
  stress: { title: "Stress" },
  hope: { title: "Hope" },
  temptation: { title: "Temptation" },
  video: { title: "Video" },
  faith: { title: "Faith" },
  encouragement: { title: "Encouragement" },
  peace: { title: "Peace" },
  "young-adults": { title: "Young Adults" },
  "biblical-study": { title: "Biblical Study" },
  psalm: { title: "Psalm" },
  james: { title: "James" },
  deuteronomy: { title: "Deuteronomy" },
  "featured-plans": { title: "Featured Plans" },
  "whole-bible": { title: "Whole Bible" },
  "youversion-originals": { title: "YouVersion Originals" },
  "year-long-bible-plan": { title: "Year Long Bible Plan" },
  "christmas-and-advent-plans": { title: "Christmas and Advent Plans" },
  "email-comm-holy-week-2021": { title: "Holy Week" },
  "email-int-year-long-plans-2021": { title: "Year Long Plans" },
  "year-long-bible-plans": { title: "Year Long Bible Plans" },
  "read-through-the-bible": { title: "Read Through the Bible" },
  "through-the-new-testament": { title: "Through the New Testament" },
  "30-day-bible-challenge": { title: "30 Day Bible Challenge" },
  "top-2025-plans": { title: "Top 2025 Plans" },
};

const messages = {
  plans: {
    collections: collectionSentinels,
    collectionModal: {
      addTitle: "Add Collection",
      editTitle: "Edit Collection",
      setIdLabel: "Set ID",
      displayNameLabel: "Display Name",
      displayNamePlaceholder: "e.g., Christmas Plans",
      chooseFromList: "Choose from List",
      enterManually: "Enter Manually",
      collectionLabel: "Collection",
      selectPlaceholder: "-- Select a Collection --",
      collectionsAvailable:
        "{count} {count, plural, one {collection} other {collections}} available",
      setIdPlaceholder: "e.g., 17",
      cassiHint: "The collection set ID (find IDs at",
      cassiLinkText: "Cassi",
      cancel: "Cancel",
      validating: "Validating...",
      saving: "Saving...",
      adding: "Adding...",
      save: "Save",
      addCollection: "Add Collection",
      validatingStatus: "Validating collection ID...",
      addingStatus: "Adding collection...",
      errorDisplayNameRequired: "Display name is required",
      errorSelectCollection: "Please select a collection",
      errorValidSetId: "Valid Set ID is required",
      errorInvalidId: "Invalid collection ID",
      errorFailedSave: "Failed to save collection",
      errorFailedAdd: "Failed to add collection",
    },
  },
};

function setup(
  overrides: Partial<{
    editCollection: CollectionData | null;
    onClose: () => void;
    addCollection: (
      userId: string,
      coll: { id: number; title: string; slug: string },
    ) => Promise<void>;
    updateCollection: (
      userId: string,
      collectionId: number,
      data: { title: string },
    ) => Promise<void>;
  }> = {},
) {
  const props = {
    userId: USER,
    editCollection: overrides.editCollection ?? null,
    onClose: overrides.onClose ?? mock(() => {}),
    addCollection: overrides.addCollection ?? mock(async () => {}),
    updateCollection: overrides.updateCollection ?? mock(async () => {}),
    fetchCollectionInfo: mock(async () => ({ valid: true })),
  };
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <CollectionModal {...props} />
    </NextIntlClientProvider>,
  );
  return props;
}

describe("CollectionModal", () => {
  it("shows the Add heading and disables submit until a preset is chosen", () => {
    setup();

    expect(screen.getByRole("heading", { name: "Add Collection" })).toBeDefined();

    const submit = screen.getByRole("button", { name: "Add Collection" });
    expect((submit as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(screen.getByLabelText("Collection"), {
      target: { value: "2" },
    });

    expect((submit as HTMLButtonElement).disabled).toBe(false);
  });

  it("adds the selected preset collection on submit", async () => {
    const addCollection = mock(async () => {});
    setup({ addCollection });

    fireEvent.change(screen.getByLabelText("Collection"), {
      target: { value: "2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add Collection" }));

    await waitFor(() => {
      expect(addCollection).toHaveBeenCalledTimes(1);
    });
    expect(addCollection).toHaveBeenCalledWith(USER, {
      id: 2,
      title: "Prayer",
      slug: "prayer",
    });
  });

  it("shows the Edit heading with a disabled Set ID and updates the title", async () => {
    const updateCollection = mock(async () => {});
    setup({
      editCollection: { id: 17, title: "Christmas", slug: "christmas" },
      updateCollection,
    });

    expect(screen.getByRole("heading", { name: "Edit Collection" })).toBeDefined();
    expect((screen.getByLabelText("Set ID") as HTMLInputElement).disabled).toBe(
      true,
    );

    fireEvent.change(screen.getByLabelText("Display Name"), {
      target: { value: "Christmas 2026" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(updateCollection).toHaveBeenCalledTimes(1);
    });
    expect(updateCollection).toHaveBeenCalledWith(USER, 17, {
      title: "Christmas 2026",
    });
  });

  it("disables Save when the title is only whitespace", () => {
    setup({
      editCollection: { id: 17, title: "Christmas", slug: "christmas" },
    });

    fireEvent.change(screen.getByLabelText("Display Name"), {
      target: { value: "   " },
    });

    expect(
      (screen.getByRole("button", { name: "Save" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });

  it("surfaces a required-title error when an empty edit form is submitted directly", () => {
    const updateCollection = mock(async () => {});
    setup({
      editCollection: { id: 17, title: "Christmas", slug: "christmas" },
      updateCollection,
    });

    const input = screen.getByLabelText("Display Name");
    fireEvent.change(input, { target: { value: "   " } });
    fireEvent.submit(input.closest("form")!);

    expect(screen.getByText("Display name is required")).toBeDefined();
    expect(updateCollection).not.toHaveBeenCalled();
  });

  it("closes when the Escape key is pressed", () => {
    const onClose = mock(() => {});
    setup({ onClose });

    fireEvent.keyDown(document.body, { key: "Escape" });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes when Cancel is clicked", () => {
    const onClose = mock(() => {});
    setup({ onClose });

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("renders the prayer collection title from the catalog sentinel (proves localizedPresetTitle uses t())", () => {
    setup();
    // The preset-select should contain the sentinel title for the "prayer" slug
    // (COLLECTION_PRESETS[0] = {id: 2, slug: "prayer"}).
    // A raw passthrough would show the English "Prayer"; sentinel proves catalog lookup.
    const select = screen.getByLabelText("Collection");
    const prayerOption = Array.from(select.querySelectorAll("option")).find(
      (opt) => opt.value === "2",
    );
    expect(prayerOption).toBeDefined();
    expect(prayerOption!.textContent).toContain("SENTINEL_PRAYER_COLLECTION");
  });
});
