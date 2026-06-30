import { describe, expect, it, mock } from "bun:test";
import { render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

// Stub the Zustand plans store so PlansPageClient renders without a real store.
mock.module("@/stores/plans", () => ({
  usePlansStore: (selector: (s: unknown) => unknown) => {
    const state = {
      currentSetId: null,
      collectionsData: null,
      plansData: null,
      selectedLanguages: [],
      viewMode: "collections",
      loading: false,
      loadingPhase: null,
      backgroundLoading: false,
      error: null,
      setLoading: () => {},
      setError: () => {},
      setCollectionsData: () => {},
      setPlansData: () => {},
      mergePlansData: () => {},
      setSelectedLanguages: () => {},
      setViewMode: () => {},
      setBackgroundLoading: () => {},
    };
    return selector(state);
  },
}));

// Stub hooks that need external providers.
mock.module("@/hooks/use-user-collections", () => ({
  useUserCollections: (_initial: unknown) => ({
    collections: [],
    addCollection: async () => {},
    updateCollection: async () => {},
    deleteCollection: async () => {},
    fetchCollectionInfo: async () => ({ valid: false }),
  }),
}));

mock.module("@/hooks/use-delayed-flag", () => ({
  useDelayedFlag: () => false,
}));

import PlansPageClient from "./PlansPageClient";
import type { AuthUser } from "@/lib/auth-user";

const user: AuthUser = {
  uid: "user-1",
  email: "test@youversion.com",
  displayName: "Test User",
  photoURL: null,
};

// SENTINEL value — deliberately distinct from English so this assertion
// can only pass when the i18n catalog path is correctly wired to the component.
const messages = {
  plans: {
    heroEyebrow: "SENTINEL_PLANS",
    heroTitle: "SENTINEL_PLANS_TITLE",
    step1Title: "Choose a collection set",
    step1Hint: "Pick a saved set, search the master list, or enter a set ID.",
    savedCollectionsHeading: "Saved collections",
    savedCollectionsDescription: "One click loads the set. Manage to rename or remove entries.",
    backgroundLoadingToast: "Loading additional plans in the background",
    addToMyList: "Add to My List",
    dismissNotification: "Dismiss notification",
    dismissError: "Dismiss error",
    errorPrefix: "Error:",
    refreshButton: "Refresh this set",
    refreshingButton: "Refreshing...",
    refreshedButton: "Refreshed",
    refreshBypassHint: "Bypasses cache for the latest data",
    step2Title: "Filter languages",
    step2Hint: "Narrow the results to the translations you care about.",
    step3Title: 'Results for "{slug}"',
    step3HintNoLanguage: "Select at least one language to view plans.",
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

describe("PlansPageClient i18n", () => {
  it("renders a localized eyebrow from the plans catalog (sentinel wiring test)", () => {
    const { getByText } = render(
      <NextIntlClientProvider locale="en" messages={messages}>
        <PlansPageClient
          user={user}
          initialLanguageData={{ language_tags: [], language_sets: {} }}
          initialMasterCollections={[]}
          initialUserCollections={[]}
        />
      </NextIntlClientProvider>,
    );
    // Proves the t("plans.heroEyebrow") path is reached — would fail if
    // the component used a hardcoded string or the wrong catalog key.
    expect(getByText("SENTINEL_PLANS")).toBeDefined();
  });
});
