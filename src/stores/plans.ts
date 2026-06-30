import { create } from "zustand";

// Types
export interface CollectionInfo {
  language: string;
  collection_id: string;
  url: string;
}

export interface CollectionsData {
  set_id: number;
  slug: string;
  collections: CollectionInfo[];
  cassi_url: string;
  cached?: boolean;
}

export interface Plan {
  id: string;
  rating: number;
  url: string;
  title?: string;
  description?: string;
  days?: number;
  publisher?: string;
}

export interface PlansData {
  set_id: number;
  slug: string;
  plans_by_language: Record<string, Plan[]>;
  available_languages: string[];
  cached?: boolean;
}

export interface LanguageData {
  language_tags: string[];
  language_sets: Record<string, string[]>;
}

export type LoadingPhase =
  | "idle"
  | "collections"
  | "plans"
  | "refresh"
  | "background";

// Store state
interface PlansState {
  currentSetId: number | null;
  collectionsData: CollectionsData | null;
  plansData: PlansData | null;
  languageData: LanguageData | null;
  selectedLanguages: string[];
  viewMode: "collections" | "plans";
  loading: boolean;
  loadingPhase: LoadingPhase;
  backgroundLoading: boolean;
  error: string | null;
}

interface PlansActions {
  setLoading: (loading: boolean, phase?: LoadingPhase) => void;
  setBackgroundLoading: (backgroundLoading: boolean) => void;
  setError: (error: string | null) => void;
  setLanguageData: (data: LanguageData) => void;
  setCollectionsData: (data: CollectionsData, setLoadingFalse?: boolean) => void;
  setPlansData: (data: PlansData) => void;
  mergePlansData: (data: PlansData) => void;
  setSelectedLanguages: (languages: string[]) => void;
  toggleLanguage: (language: string) => void;
  setViewMode: (mode: "collections" | "plans") => void;
  reset: () => void;
}

const initialState: PlansState = {
  currentSetId: null,
  collectionsData: null,
  plansData: null,
  languageData: null,
  selectedLanguages: [],
  viewMode: "collections",
  loading: false,
  loadingPhase: "idle",
  backgroundLoading: false,
  error: null,
};

export const usePlansStore = create<PlansState & PlansActions>((set, get) => ({
  ...initialState,

  // Set loading state
  setLoading(loading: boolean, phase: LoadingPhase = "idle") {
    set((state) => ({
      loading,
      loadingPhase: loading ? phase : "idle",
      error: loading ? null : state.error,
    }));
  },

  // Set background loading state
  setBackgroundLoading(backgroundLoading: boolean) {
    set({
      backgroundLoading,
      loadingPhase: backgroundLoading ? "background" : "idle",
    });
  },

  // Set error
  setError(error: string | null) {
    set({ error, loading: false, loadingPhase: "idle" });
  },

  // Set language data
  setLanguageData(data: LanguageData) {
    set({ languageData: data });
  },

  // Set collections data and default to English only
  setCollectionsData(data: CollectionsData, setLoadingFalse: boolean = true) {
    // Default to English ('en') if available, otherwise use first language or all
    const availableLanguages = data.collections.map((c) => c.language);
    const defaultLanguages = availableLanguages.includes("en")
      ? ["en"]
      : availableLanguages.length > 0
        ? [availableLanguages[0]]
        : availableLanguages;

    set((state) => ({
      collectionsData: data,
      currentSetId: data.set_id,
      selectedLanguages: defaultLanguages,
      viewMode: "collections" as const,
      loading: setLoadingFalse ? false : state.loading,
      loadingPhase:
        setLoadingFalse || !state.loading ? "idle" : state.loadingPhase,
      error: null,
    }));
  },

  // Set plans data
  setPlansData(data: PlansData) {
    set({
      plansData: data,
      viewMode: "plans",
      loading: false,
      loadingPhase: "idle",
    });
  },

  // Merge additional plans data (for progressive loading)
  mergePlansData(data: PlansData) {
    const state = get();
    if (!state.plansData || state.plansData.set_id !== data.set_id) {
      // If no existing data or different set_id, just replace
      set({
        plansData: data,
        loading: false,
        loadingPhase: "idle",
      });
      return;
    }

    // Merge plans by language, avoiding duplicates
    const mergedPlansByLanguage: Record<string, Plan[]> = {
      ...state.plansData.plans_by_language,
    };

    for (const [lang, newPlans] of Object.entries(data.plans_by_language)) {
      const existingPlans = mergedPlansByLanguage[lang] || [];
      const existingIds = new Set(existingPlans.map((p) => p.id));

      // Add only plans that don't already exist
      const uniqueNewPlans = newPlans.filter((p) => !existingIds.has(p.id));
      mergedPlansByLanguage[lang] = [...existingPlans, ...uniqueNewPlans];
    }

    // Merge available languages
    const mergedLanguages = Array.from(
      new Set([
        ...state.plansData.available_languages,
        ...data.available_languages,
      ]),
    );

    set({
      plansData: {
        ...data,
        plans_by_language: mergedPlansByLanguage,
        available_languages: mergedLanguages,
      },
      loading: false,
      loadingPhase: "idle",
    });
  },

  // Update selected languages
  setSelectedLanguages(languages: string[]) {
    set({ selectedLanguages: languages });
  },

  // Toggle a single language
  toggleLanguage(language: string) {
    const state = get();
    const isSelected = state.selectedLanguages.includes(language);
    const selectedLanguages = isSelected
      ? state.selectedLanguages.filter((l) => l !== language)
      : [...state.selectedLanguages, language];
    set({ selectedLanguages });
  },

  // Set view mode
  setViewMode(mode: "collections" | "plans") {
    set({ viewMode: mode });
  },

  // Reset state
  reset() {
    const state = get();
    set({
      ...initialState,
      languageData: state.languageData,
    });
  },
}));

// Derived selectors (replacements for Svelte derived stores)
export const selectFilteredCollections = (state: PlansState) => {
  if (!state.collectionsData) return [];
  return state.collectionsData.collections.filter((c) =>
    state.selectedLanguages.includes(c.language),
  );
};

export const selectFilteredPlans = (state: PlansState) => {
  if (!state.plansData) return {};
  const result: Record<string, Plan[]> = {};
  for (const lang of state.selectedLanguages) {
    if (state.plansData.plans_by_language[lang]) {
      result[lang] = state.plansData.plans_by_language[lang];
    }
  }
  return result;
};
