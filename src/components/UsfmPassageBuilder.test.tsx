import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import UsfmPassageBuilder from "@/components/UsfmPassageBuilder";

// Minimal prop set — VersionManager needs the versions array at minimum.
const noop = async () => {};
const noopSync = () => {};
const defaultProps = {
  idPrefix: "test",
  versionsSorted: [],
  versionId: "",
  onVersionChange: noopSync,
  addVersion: noop,
  updateVersion: noop,
  deleteVersion: noop,
  fetchVersionInfo: async () => ({ valid: false }),
  selBook: "",
  selChapter: "",
  selFrom: "",
  selTo: "",
  setSelBook: noopSync,
  setSelChapter: noopSync,
  setSelFrom: noopSync,
  setSelTo: noopSync,
  onReset: noopSync,
};

// books messages: every USFM key mapped to itself so the sentinel for GEN
// is distinguishable from the English data-file string "Genesis".
const bookMessages: Record<string, string> = {
  GEN: "SENTINEL_GEN",
  EXO: "EXO", LEV: "LEV", NUM: "NUM", DEU: "DEU",
  JOS: "JOS", JDG: "JDG", RUT: "RUT",
  "1SA": "1SA", "2SA": "2SA", "1KI": "1KI", "2KI": "2KI",
  "1CH": "1CH", "2CH": "2CH", EZR: "EZR", NEH: "NEH", EST: "EST",
  JOB: "JOB", PSA: "PSA", PRO: "PRO", ECC: "ECC", SNG: "SNG",
  ISA: "ISA", JER: "JER", LAM: "LAM", EZK: "EZK", DAN: "DAN",
  HOS: "HOS", JOL: "JOL", AMO: "AMO", OBA: "OBA", JON: "JON",
  MIC: "MIC", NAM: "NAM", HAB: "HAB", ZEP: "ZEP", HAG: "HAG",
  ZEC: "ZEC", MAL: "MAL", MAT: "MAT", MRK: "MRK", LUK: "LUK",
  JHN: "JHN", ACT: "ACT", ROM: "ROM",
  "1CO": "1CO", "2CO": "2CO", GAL: "GAL", EPH: "EPH", PHP: "PHP",
  COL: "COL", "1TH": "1TH", "2TH": "2TH", "1TI": "1TI", "2TI": "2TI",
  TIT: "TIT", PHM: "PHM", HEB: "HEB", JAS: "JAS",
  "1PE": "1PE", "2PE": "2PE", "1JN": "1JN", "2JN": "2JN", "3JN": "3JN",
  JUD: "JUD", REV: "REV",
};

// SENTINEL usfm namespace — proves chrome labels use the catalog
const SENTINEL_VERSES_LABEL = "SENTINEL_VERSES";
const SENTINEL_BIBLE_VERSION = "SENTINEL_BIBLE_VERSION";

const usfmMessages = {
  versesLabel: SENTINEL_VERSES_LABEL,
  versesHelper: "Build a passage reference visually and insert it into the deeplink.",
  bibleVersionLabel: SENTINEL_BIBLE_VERSION,
  bookLabel: "Book",
  bookSelectDefault: "Select book",
  chapterLabel: "Chapter",
  chapterPlaceholder: "e.g. 3",
  verseStartLabel: "Verse start",
  verseStartPlaceholder: "e.g. 16",
  verseEndLabel: "Verse end (optional)",
  verseEndPlaceholder: "e.g. 18",
  resetButton: "Reset",
};

// VersionManager also needs versions namespace
const versionsMessages = {
  manageHeading: "Manage My Versions",
  emptyState: "No versions saved yet.",
  edit: "Edit",
  delete: "Delete",
  deleting: "...",
  addVersion: "Add Version",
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

const messages = {
  books: bookMessages,
  usfm: usfmMessages,
  versions: versionsMessages,
};

function renderWithProvider() {
  return render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <UsfmPassageBuilder {...defaultProps} />
    </NextIntlClientProvider>,
  );
}

describe("UsfmPassageBuilder i18n — usfm chrome labels", () => {
  it("SENTINEL: renders versesLabel from the usfm catalog (not hardcoded English)", () => {
    renderWithProvider();
    // SENTINEL_VERSES_LABEL appears only if t('versesLabel') is called — a hardcoded
    // "Verse(s)" string would NOT match.
    expect(screen.getByText(SENTINEL_VERSES_LABEL)).toBeDefined();
  });

  it("SENTINEL: renders bibleVersionLabel from the usfm catalog", () => {
    renderWithProvider();
    expect(screen.getByText(SENTINEL_BIBLE_VERSION)).toBeDefined();
  });
});

describe("UsfmPassageBuilder i18n — books catalog wiring", () => {
  it("renders Genesis option from the books catalog (sentinel proves t() is used, not data-file name)", () => {
    renderWithProvider();
    // If t("GEN") is called the sentinel "SENTINEL_GEN" appears in the option text.
    // A hardcoded b.name would render "Genesis" instead — which would NOT match.
    const options = screen.getAllByRole("option");
    const genOption = options.find((el) => el.getAttribute("value") === "GEN");
    expect(genOption).toBeDefined();
    expect(genOption?.textContent).toContain("SENTINEL_GEN");
  });

  it("renders all 66 book options in the select", () => {
    renderWithProvider();
    // getAllByRole("option") returns the placeholder + 66 books.
    const options = screen.getAllByRole("option");
    // At least 66 book options (one per USFM code).
    expect(options.length).toBeGreaterThanOrEqual(66);
  });

  it("renders the book select dropdown", () => {
    renderWithProvider();
    const selects = screen.getAllByRole("combobox");
    expect(selects.length).toBeGreaterThan(0);
  });
});
