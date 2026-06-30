import { describe, expect, it, mock } from "bun:test";
import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import SetIdInput from "@/components/plans/SetIdInput";

const messages = {
  plans: {
    setInput: {
      eyebrow: "Set selector",
      heading: "Select or enter a collection set ID",
      tabChooseFromList: "Choose from List",
      tabEnterManually: "Enter Manually",
      placeholder: "e.g., 17 for Christmas",
      fetchingButton: "Fetching",
      getCollectionsButton: "Get Collections",
      fetchingStatus: "Fetching collections",
      masterListCount: "{count} in master list",
      masterListCountWithSaved: "{count} in master list + {saved} saved",
      browseAllCassi: "Browse all in Cassi",
      recentlyViewed: "Recently viewed",
      loadCollectionAriaLabel: "Load {title} (set {id})",
    },
    collectionPicker: {
      searchPlaceholder: "Search collections...",
      listboxAriaLabel: "Collections",
      recentHeading: "Recent",
      enterCustomSetId: "Enter custom Set ID",
    },
  },
};

function renderWithIntl(ui: React.ReactElement) {
  return render(
    <NextIntlClientProvider locale="en" messages={messages}>
      {ui}
    </NextIntlClientProvider>
  );
}

describe("SetIdInput recently viewed chips", () => {
  it("falls back to the set ID when the title is the literal 'Unknown'", () => {
    renderWithIntl(
      <SetIdInput
        onSubmit={mock(() => {})}
        recentCollections={[
          { id: 17, title: "Unknown", slug: "Unknown", timestamp: 1 },
          { id: 405, title: "", slug: "", timestamp: 2 },
        ]}
      />,
    );

    expect(screen.getByRole("button", { name: /Set 17/ })).toBeDefined();
    expect(screen.getByRole("button", { name: /Set 405/ })).toBeDefined();
    expect(screen.queryByText("Unknown")).toBeNull();
  });

  it("loads the set when a recently-viewed chip is clicked", () => {
    const onSubmit = mock(() => {});
    renderWithIntl(
      <SetIdInput
        onSubmit={onSubmit}
        recentCollections={[
          { id: 17, title: "Christmas", slug: "christmas", timestamp: 1 },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Christmas/ }));

    expect(onSubmit).toHaveBeenCalledWith(17);
  });
});
