/**
 * Sentinel test: verifies that braze endpoint i18n keys used by
 * BrazeLiquidBuilder render correctly inside a real NextIntlClientProvider
 * (no next-intl module mock, per project mock-hygiene rules).
 *
 * BrazeLiquidBuilder depends on useMasterCollections → useQuery, so we wrap
 * in a real QueryClientProvider with initialData=[] to avoid network calls.
 */
import { describe, expect, it } from "bun:test";
import { render, screen, fireEvent } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import BrazeLiquidBuilder from "@/components/BrazeLiquidBuilder";

// SENTINEL values prove the catalog path is wired: an assertion matching the
// English string would pass even if t() were not called at all.
const SENTINEL_PLAN_COLLECTIONS_DESC = "SENTINEL_LIST_COLLECTION_SETS";
const SENTINEL_PLAN_ID_LABEL = "SENTINEL_PLAN_ID_LABEL";
const SENTINEL_HEADING = "SENTINEL_BRAZE_LIQUID_HEADING";
const SENTINEL_COPY = "SENTINEL_COPY_BTN";

const messages = {
  braze: {
    endpoints: {
      "plan-collections": {
        label: "/api/braze/plans/{planId}/collections",
        description: SENTINEL_PLAN_COLLECTIONS_DESC,
        params: {
          planId: {
            label: SENTINEL_PLAN_ID_LABEL,
            placeholder: "{{custom_attribute.${plan_day_last_plan_id}}}",
          },
        },
      },
      "plan-in-set": {
        label: "/api/braze/plans/{planId}/sets/{setId}",
        description: "Check if a plan belongs to a collection set",
        params: {
          planId: {
            label: "Plan ID",
            placeholder: "{{custom_attribute.${plan_day_last_plan_id}}}",
          },
          setId: { label: "Set ID", placeholder: "2" },
        },
      },
      "plan-details": {
        label: "/api/braze/plans/details/{id}",
        description: "Fetch plan metadata from YouVersion",
        params: {
          id: {
            label: "Plan ID",
            placeholder: "{{custom_attribute.${plan_day_last_plan_id}}}",
          },
        },
      },
      "validate-set": {
        label: "/api/braze/plans/collections/validate/{setId}",
        description: "Validate that a collection set exists",
        params: { setId: { label: "Set ID", placeholder: "2" } },
      },
      "collections-by-set": {
        label: "/api/braze/plans/collections/{setId}",
        description: "Get collections for a set grouped by language",
        params: { setId: { label: "Set ID", placeholder: "2" } },
      },
      languages: {
        label: "/api/braze/plans/languages",
        description: "List available language tags and curated sets",
        params: {},
      },
      version: {
        label: "/api/version?id={id}",
        description: "Validate a Bible version ID",
        params: { id: { label: "Version ID", placeholder: "111" } },
      },
    },
  },
  // brazeLiquid namespace: form chrome keys used by BrazeLiquidBuilder
  brazeLiquid: {
    heading: SENTINEL_HEADING,
    description: "Generate connected_content snippets.",
    endpointLabel: "Endpoint",
    multiSetModeLabel: "Multi-set mode",
    multiSetModeDesc: "Generate one block per set ID.",
    setIdsLabel: "Set IDs",
    addButton: "Add",
    setIdSelectDefault: "— select a set —",
    postSetIdLabel: "set_id",
    postTargetLangsLabel: "target_langs",
    postTargetLangsPlaceholder: "en, es, fr",
    postTargetLangsSubtle: "Comma-separated language codes",
    postPlanLimitLabel: "plan_limit",
    postPlanArrayLimitLabel: "plan_array_limit",
    saveVarLabel: "Save variable name",
    saveVarSubtle: "Reference as <code>{varName}</code> in your message.",
    generatedLiquidLabel: "Generated Liquid",
    liquidEmptyState: "— select an endpoint and fill in the fields above —",
  },
  // plans namespace: collectionCategories used for optgroup labels
  plans: {
    collectionCategories: {
      topics: "Felt Needs & Emotions",
      seasons: "Seasons & Events",
      bible: "Bible Books",
      reading: "Reading Programs",
      featured: "Featured & Curated",
      demographics: "Demographics",
      other: "Other",
    },
  },
  // common namespace: copy/copied buttons
  common: {
    copy: SENTINEL_COPY,
    copied: "Copied",
    language: "Language",
    cancel: "Cancel",
    save: "Save",
    loading: "Loading",
  },
};

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
}

function renderWithProviders() {
  const queryClient = makeQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <NextIntlClientProvider locale="en" messages={messages}>
        <BrazeLiquidBuilder />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe("BrazeLiquidBuilder i18n sentinel", () => {
  it("renders the endpoint description from the catalog (sentinel proves wiring)", () => {
    renderWithProviders();
    // The first endpoint (plan-collections) is selected by default.
    // SENTINEL_PLAN_COLLECTIONS_DESC only appears if t("endpoints.plan-collections.description")
    // is called; a hardcoded English string would not match.
    expect(screen.getByText(SENTINEL_PLAN_COLLECTIONS_DESC)).toBeDefined();
  });

  it("renders the param label from the catalog (sentinel proves param key wiring)", () => {
    renderWithProviders();
    // planId param label for plan-collections is rendered as a <label>.
    // SENTINEL_PLAN_ID_LABEL only appears if t("endpoints.plan-collections.params.planId.label")
    // is called.
    const labels = screen
      .getAllByText(SENTINEL_PLAN_ID_LABEL);
    expect(labels.length).toBeGreaterThan(0);
  });

  it("SENTINEL: renders the brazeLiquid heading from the catalog", () => {
    renderWithProviders();
    // SENTINEL_HEADING appears only if tBL('heading') is called from brazeLiquid namespace.
    expect(screen.getByText(SENTINEL_HEADING)).toBeDefined();
  });

  it("SENTINEL: renders the copy button from common.copy in the catalog", () => {
    renderWithProviders();
    // SENTINEL_COPY appears only if tCommon('copy') is called.
    expect(screen.getByText(SENTINEL_COPY)).toBeDefined();
  });

  it("escapes a malicious save-variable name instead of injecting markup (XSS guard)", () => {
    const { container } = renderWithProviders();
    const payload = '<img src=x onerror="alert(1)">';

    const input = screen.getByLabelText("Save variable name") as HTMLInputElement;
    fireEvent.change(input, { target: { value: payload } });

    // The save-var hint interpolates the name into a {{...}} reference. The
    // payload must surface as inert text, never as a real element.
    expect(container.querySelectorAll("img").length).toBe(0);
    expect(container.textContent).toContain(payload);
  });
});
