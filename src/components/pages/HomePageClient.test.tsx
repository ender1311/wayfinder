import { describe, expect, it, mock } from "bun:test";
import { render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

// Mock narrow seams so HomePageClient renders without providers.
// useSaveUserLink uses trpc; useUserVersions uses react-query's useQueryClient.
// Both need real React Query / tRPC providers — stub them instead.
mock.module("@/hooks/use-save-user-link", () => ({
  useSaveUserLink: () => ({ mutateAsync: async () => {} }),
}));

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

import HomePageClient from "./HomePageClient";
import type { AuthUser } from "@/lib/auth-user";

const user: AuthUser = {
  uid: "user-1",
  email: "test@youversion.com",
  displayName: "Test User",
  photoURL: null,
};

// Use SENTINEL values distinct from English strings to prove the catalog path
// is wired — assertions equal to the English text would pass even if t() were
// not called.
const messages = {
  home: {
    campaignNameLabel: "SENTINEL_CAMPAIGN_LABEL",
    "templates": {
      "guided-scripture": {
        label: "SENTINEL_GUIDED_SCRIPTURE_LABEL",
        description: "SENTINEL_GUIDED_SCRIPTURE_DESC",
      },
      "bible-reading": { label: "Bible Reading", description: "desc" },
      "audio-bible": { label: "Audio Bible", description: "desc" },
      "reading-plans": { label: "Reading Plans", description: "desc" },
      "prayer": { label: "Prayer", description: "desc" },
      "verse-of-the-day": { label: "Verse of the Day", description: "desc" },
      "give": { label: "Give", description: "desc" },
      "partner-page": { label: "Partner Page", description: "desc" },
      "partner-guides": { label: "Partner Guides", description: "desc" },
    },
    partnerGuides: {
      "kids-bible-experience": { label: "Kids Bible Experience", description: "desc" },
      "247-prayer": { label: "24/7 Prayer", description: "desc" },
      "bible-project": { label: "Bible Project", description: "desc" },
      "reclaim-today": { label: "Reclaim Today", description: "desc" },
      "passion-movement": { label: "Passion Movement", description: "desc" },
      "jesus-net": { label: "Jesus.net", description: "desc" },
      "global-catholic-voices": { label: "Global Catholic Voices", description: "desc" },
    },
    partnerPages: {
      "8ca25bec-c99d-43cb-96a4-13dc82ab525e": { label: "Museum of the Bible" },
      "5923a1f7-cf0a-4832-9bcc-b88aca5c514a": { label: "Church of the Highlands" },
      "b70c5af0-0b4c-41c5-82e2-defff55746d7": { label: "Gateway Church" },
    },
  },
};

describe("HomePageClient i18n", () => {
  it("renders a localized label from the home catalog", () => {
    const { getByText } = render(
      <NextIntlClientProvider locale="en" messages={messages}>
        <HomePageClient user={user} initialVersions={[]} />
      </NextIntlClientProvider>,
    );
    expect(getByText("SENTINEL_CAMPAIGN_LABEL")).toBeDefined();
  });

  it("renders template label from catalog (sentinel proves t() is called)", () => {
    const { container } = render(
      <NextIntlClientProvider locale="en" messages={messages}>
        <HomePageClient user={user} initialVersions={[]} />
      </NextIntlClientProvider>,
    );
    // The template select option must contain the sentinel label from the catalog
    const options = container.querySelectorAll("select#template option");
    const firstOption = options[0] as HTMLOptionElement;
    expect(firstOption.textContent).toContain("SENTINEL_GUIDED_SCRIPTURE_LABEL");
    expect(firstOption.textContent).toContain("SENTINEL_GUIDED_SCRIPTURE_DESC");
  });
});
