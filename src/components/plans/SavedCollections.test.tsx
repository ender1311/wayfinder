import { describe, expect, it, mock } from "bun:test";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import SavedCollections from "@/components/plans/SavedCollections";
import type { CollectionData } from "@/components/plans/CollectionModal";

const USER = "user-1";

const COLLECTIONS: CollectionData[] = [
  { id: 17, title: "Christmas", slug: "christmas" },
  { id: 405, title: "Biblical Study", slug: "biblical-study" },
];

const messages = {
  plans: {
    savedCollectionList: {
      emptyState: "No saved collections yet.",
      addCollection: "+ Add a collection",
      loadAriaLabel: "Load {title} (set {id})",
      editAriaLabel: "Edit {title}",
      deleteAriaLabel: "Delete {title}",
      editButton: "Edit",
      deleteButton: "Delete",
      manageButton: "Manage",
      doneButton: "Done",
      addCollectionLink: "+ Add collection",
    },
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
    collectionPicker: {
      searchPlaceholder: "Search collections...",
      listboxAriaLabel: "Collections",
      recentHeading: "Recent",
      enterCustomSetId: "Enter custom Set ID",
    },
  },
};

function setup(
  overrides: Partial<{
    collections: CollectionData[];
    onSelect: (id: number) => void;
    deleteCollection: (userId: string, collectionId: number) => Promise<void>;
  }> = {},
) {
  const props = {
    userId: USER,
    collections: overrides.collections ?? COLLECTIONS,
    onSelect: overrides.onSelect ?? mock(() => {}),
    deleteCollection: overrides.deleteCollection ?? mock(async () => {}),
    addCollection: mock(async () => {}),
    updateCollection: mock(async () => {}),
    fetchCollectionInfo: mock(async () => ({ valid: true })),
  };
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <SavedCollections {...props} />
    </NextIntlClientProvider>
  );
  return props;
}

describe("SavedCollections", () => {
  it("loads a collection with a single click on its chip", () => {
    const onSelect = mock(() => {});
    setup({ onSelect });

    fireEvent.click(screen.getByRole("button", { name: /Load Christmas/ }));

    expect(onSelect).toHaveBeenCalledWith(17);
  });

  it("hides edit/delete controls until manage mode is enabled", () => {
    setup();

    expect(screen.queryByRole("button", { name: /Edit Christmas/ })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Manage" }));

    expect(screen.getByRole("button", { name: /Edit Christmas/ })).toBeDefined();
    expect(screen.getByRole("button", { name: /Delete Christmas/ })).toBeDefined();
  });

  it("calls deleteCollection and disables the button while deleting", async () => {
    let resolveDelete: () => void = () => {};
    const deleteCollection = mock(
      () =>
        new Promise<void>((resolve) => {
          resolveDelete = resolve;
        }),
    );
    setup({ deleteCollection });

    fireEvent.click(screen.getByRole("button", { name: "Manage" }));
    const deleteButton = screen.getByRole("button", { name: /Delete Christmas/ });
    fireEvent.click(deleteButton);

    expect((deleteButton as HTMLButtonElement).disabled).toBe(true);
    expect(deleteCollection).toHaveBeenCalledWith(USER, 17);

    resolveDelete();
    await waitFor(() => {
      expect((deleteButton as HTMLButtonElement).disabled).toBe(false);
    });
  });

  it("shows an empty state with an add CTA when there are no collections", () => {
    setup({ collections: [] });

    expect(screen.getByText(/No saved collections yet/i)).toBeDefined();
    expect(screen.getByRole("button", { name: /Add a collection/ })).toBeDefined();
  });

  it("opens the add-collection modal from the CTA", async () => {
    setup({ collections: [] });

    fireEvent.click(screen.getByRole("button", { name: /Add a collection/ }));

    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeDefined();
    });
  });
});
