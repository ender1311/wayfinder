'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useTranslations } from 'next-intl';
import SetIdInput from '@/components/plans/SetIdInput';
import CollectionsList from '@/components/plans/CollectionsList';
import PlansList from '@/components/plans/PlansList';
import LanguageFilter from '@/components/plans/LanguageFilter';
import SavedCollections from '@/components/plans/SavedCollections';
import StepSection from '@/components/plans/StepSection';
import ResultsViewSwitch from '@/components/plans/ResultsViewSwitch';
import { PageHero } from '@/components/PageHero';
import {
  CollectionsSectionSkeleton,
  PlansSectionSkeleton,
} from '@/components/plans/PlansLoadingSkeleton';
import { useUserCollections } from '@/hooks/use-user-collections';
import { useDelayedFlag } from '@/hooks/use-delayed-flag';
import { DEFAULT_PLAN_LIMIT } from '@/lib/constants';
import type { AuthUser } from '@/lib/auth-user';
import type { LanguageDisplayMode } from '@/lib/data/language-names';
import { usePlansStore, type CollectionsData, type PlansData, type LanguageData } from '@/stores/plans';
import type { Collection, DiscoveredCollection } from '@/types/collection';
import { collectionDisplayTitle, selectMergedCollections } from '@/lib/data/collections';

const NOTIFICATION_DISMISS_MS = 4000;
const NOTIFICATION_SAVE_DISMISS_MS = 8000;
const REFRESH_CONFIRM_MS = 1500;
const RESULTS_SECTION_ID = 'plans-results';

interface Notification {
  id: number;
  message: string;
  type: 'success' | 'error';
  canSave?: boolean;
}

interface PlansPageClientProps {
  user: AuthUser;
  initialLanguageData: LanguageData;
  initialMasterCollections: DiscoveredCollection[];
  initialUserCollections: Collection[];
}

export default function PlansPageClient({
  user,
  initialLanguageData,
  initialMasterCollections,
  initialUserCollections,
}: PlansPageClientProps) {
  const t = useTranslations('plans');

  const currentSetId = usePlansStore((state) => state.currentSetId);
  const collectionsData = usePlansStore((state) => state.collectionsData);
  const plansData = usePlansStore((state) => state.plansData);
  const selectedLanguages = usePlansStore((state) => state.selectedLanguages);
  const viewMode = usePlansStore((state) => state.viewMode);
  const storeLoading = usePlansStore((state) => state.loading);
  const loadingPhase = usePlansStore((state) => state.loadingPhase);
  const backgroundLoading = usePlansStore((state) => state.backgroundLoading);
  const storeError = usePlansStore((state) => state.error);
  const setLoading = usePlansStore((state) => state.setLoading);
  const setError = usePlansStore((state) => state.setError);
  const setCollectionsData = usePlansStore((state) => state.setCollectionsData);
  const setPlansData = usePlansStore((state) => state.setPlansData);
  const mergePlansData = usePlansStore((state) => state.mergePlansData);
  const setSelectedLanguages = usePlansStore((state) => state.setSelectedLanguages);
  const setViewMode = usePlansStore((state) => state.setViewMode);
  const setBackgroundLoading = usePlansStore((state) => state.setBackgroundLoading);

  const {
    collections: userCollections,
    addCollection,
    updateCollection,
    deleteCollection,
    fetchCollectionInfo,
  } = useUserCollections(initialUserCollections);
  const [discoveredCollections, setDiscoveredCollections] = useState(initialMasterCollections);
  const masterCollections = useMemo(
    () => selectMergedCollections(discoveredCollections),
    [discoveredCollections]
  );
  // Global recently-used: top 5 from master_collections sorted by lastAccessedAt (server-sorted)
  const recentlyUsed = useMemo(
    () =>
      discoveredCollections
        .filter((c) => c.lastAccessedAt)
        .slice(0, 5)
        .map((c) => ({ id: c.id, title: c.title, slug: c.slug, timestamp: new Date(c.lastAccessedAt!).getTime() })),
    [discoveredCollections]
  );
  const languageData = initialLanguageData;
  const addUserCollection = useCallback(
    async (_userId: string, collection: Omit<Collection, 'createdAt'>) => {
      await addCollection(collection);
    },
    [addCollection]
  );
  const updateUserCollection = useCallback(
    async (_userId: string, collectionId: number, data: { title: string }) => {
      await updateCollection(collectionId, data);
    },
    [updateCollection]
  );
  const deleteUserCollection = useCallback(
    async (_userId: string, collectionId: number) => {
      await deleteCollection(collectionId);
    },
    [deleteCollection]
  );

  const [notification, setNotification] = useState<Notification | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [justRefreshed, setJustRefreshed] = useState(false);
  const [languageDisplayMode, setLanguageDisplayMode] = useState<LanguageDisplayMode>('language_locale');

  const notificationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notificationIdRef = useRef(0);
  const refreshConfirmTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showCollectionsSkeleton = useDelayedFlag(
    storeLoading && loadingPhase === 'collections'
  );
  const showPlansSkeleton = useDelayedFlag(storeLoading && loadingPhase === 'plans');
  const showBackgroundToast = useDelayedFlag(backgroundLoading, 150, 1200);

  const totalPlansLoaded = useMemo(() => {
    if (!plansData || !currentSetId || plansData.set_id !== currentSetId) return 0;
    return Object.values(plansData.plans_by_language).reduce(
      (total, plans) => total + plans.length,
      0
    );
  }, [currentSetId, plansData]);

  const isCurrentCollectionSaved = useMemo(() => {
    if (!collectionsData) return false;
    return userCollections.some((collection) => collection.id === collectionsData.set_id);
  }, [collectionsData, userCollections]);

  const showNotification = useCallback((message: string, type: 'success' | 'error' = 'success', canSave = false) => {
    if (notificationTimeoutRef.current) {
      clearTimeout(notificationTimeoutRef.current);
    }

    notificationIdRef.current += 1;
    setNotification({ id: notificationIdRef.current, message, type, canSave });
    notificationTimeoutRef.current = setTimeout(() => {
      setNotification(null);
    }, canSave ? NOTIFICATION_SAVE_DISMISS_MS : NOTIFICATION_DISMISS_MS);
  }, []);

  const dismissNotification = useCallback(() => {
    if (notificationTimeoutRef.current) {
      clearTimeout(notificationTimeoutRef.current);
    }
    setNotification(null);
  }, []);

  useEffect(() => {
    return () => {
      if (notificationTimeoutRef.current) {
        clearTimeout(notificationTimeoutRef.current);
      }
      if (refreshConfirmTimeoutRef.current) {
        clearTimeout(refreshConfirmTimeoutRef.current);
      }
    };
  }, []);

  const loadedSetId = collectionsData?.set_id;
  const prevSetIdRef = useRef(loadedSetId);
  useEffect(() => {
    // Only scroll when a *new* set loads, not when remounting with persisted store data.
    if (loadedSetId === prevSetIdRef.current) return;
    prevSetIdRef.current = loadedSetId;
    if (!loadedSetId) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    // happy-dom doesn't implement scrollIntoView — guard with ?.
    document.getElementById(RESULTS_SECTION_ID)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }, [loadedSetId]);

  const addDiscoveredCollection = useCallback(
    (id: number, slug: string, title: string) => {
      // Optimistically move the touched collection to the front of the list so
      // recentlyUsed reflects it immediately, without waiting for the server.
      const now = new Date().toISOString();
      setDiscoveredCollections((prev) => {
        const existing = prev.find((c) => c.id === id);
        const updated: typeof prev[0] = existing
          ? { ...existing, lastAccessedAt: now }
          : { id, slug, title, category: "other", lastAccessedAt: now };
        return [updated, ...prev.filter((c) => c.id !== id)];
      });

      // Fire-and-forget: bump last_accessed_at on the server; ignore the
      // response since the client state is already updated optimistically.
      fetch('/api/master-collections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, slug, title }),
      }).catch((error) => {
        console.error('[plans] Failed to touch master collection', { id, error });
      });
    },
    []
  );

  const fetchPlans = useCallback(
    async (setId: number, targetLanguages: string[], forceRefresh = false) => {
      setBackgroundLoading(true);
      try {
        const response = await fetch('/api/plans/process', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            set_id: setId,
            target_langs: targetLanguages,
            plan_limit: DEFAULT_PLAN_LIMIT,
            plan_array_limit: DEFAULT_PLAN_LIMIT,
            force_refresh: forceRefresh,
          }),
        });

        if (!response.ok) {
          throw new Error('Failed to fetch plans');
        }

        const data: PlansData = await response.json();
        if (usePlansStore.getState().currentSetId !== setId) return;

        // Use mergePlansData (not setPlansData) to store background data
        // without auto-switching viewMode to 'plans'. The user should
        // explicitly click "View Plans" to switch views.
        mergePlansData(data);
      } catch (error) {
        console.error('Plan fetch failed:', error);
      } finally {
        // Only the request for the currently-selected set owns the loading
        // flag; a superseded fetch must not clear a newer request's spinner.
        if (usePlansStore.getState().currentSetId === setId) {
          setBackgroundLoading(false);
        }
      }
    },
    [mergePlansData, setBackgroundLoading]
  );

  const handleSetIdSubmit = useCallback(
    async (setId: number, forceRefresh = false) => {
      setLoading(true, forceRefresh ? 'refresh' : 'collections');
      setError(null);
      dismissNotification();

      try {
        const url = forceRefresh
          ? `/api/plans/collections/${setId}?refresh=true`
          : `/api/plans/collections/${setId}`;
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error('Failed to fetch collections');
        }

        const data: CollectionsData = await response.json();
        setCollectionsData(data, false);

        // Touch master_collections fire-and-forget: updates local state
        // optimistically and sends the server upsert in the background.
        addDiscoveredCollection(setId, data.slug, data.slug);

        const alreadySaved = userCollections.some((collection) => collection.id === setId);
        showNotification(
          `Loaded "${data.slug}" collection with ${data.collections.length} languages`,
          'success',
          !alreadySaved
        );

        const allLanguages = data.collections.map((collection) => collection.language);
        if (allLanguages.length > 0) {
          void fetchPlans(setId, allLanguages, forceRefresh);
        }
      } catch (error) {
        setError(error instanceof Error ? error.message : 'An error occurred');
      } finally {
        setLoading(false);
      }
    },
    [
      addDiscoveredCollection,
      dismissNotification,
      fetchPlans,
      setCollectionsData,
      setError,
      setLoading,
      showNotification,
      userCollections,
    ]
  );

  const handleViewPlans = useCallback(
    async (forceRefresh = false) => {
      if (!currentSetId || selectedLanguages.length === 0) return;

      if (!forceRefresh && plansData && plansData.set_id === currentSetId) {
        const allLanguagesAvailable = selectedLanguages.every(
          (language) => language in plansData.plans_by_language
        );
        if (allLanguagesAvailable) {
          setViewMode('plans');
          return;
        }
      }

      setLoading(true, forceRefresh ? 'refresh' : 'plans');
      setError(null);

      try {
        const response = await fetch('/api/plans/process', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            set_id: currentSetId,
            target_langs: selectedLanguages,
            plan_limit: DEFAULT_PLAN_LIMIT,
            plan_array_limit: DEFAULT_PLAN_LIMIT,
            force_refresh: forceRefresh,
          }),
        });

        if (!response.ok) {
          throw new Error('Failed to fetch plans');
        }

        const data: PlansData = await response.json();
        setPlansData(data);
      } catch (error) {
        setError(error instanceof Error ? error.message : 'An error occurred');
      } finally {
        setLoading(false);
      }
    },
    [
      currentSetId,
      plansData,
      selectedLanguages,
      setError,
      setLoading,
      setPlansData,
      setViewMode,
    ]
  );

  const handleLanguageFilterChange = useCallback(
    (languages: string[]) => {
      setSelectedLanguages(languages);
    },
    [setSelectedLanguages]
  );

  const handleSaveCurrentCollection = useCallback(async () => {
    if (!collectionsData || !user) return;

    try {
      await addCollection({
        id: collectionsData.set_id,
        title: collectionsData.slug,
        slug: collectionsData.slug,
      });
      dismissNotification();
      showNotification(`"${collectionsData.slug}" added to your saved collections`);
    } catch (error) {
      console.error('Failed to save collection:', error);
      showNotification(
        `Failed to save collection: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'error'
      );
    }
  }, [addCollection, collectionsData, dismissNotification, showNotification, user]);

  const handleRefreshData = useCallback(async () => {
    if (!currentSetId) return;

    setIsRefreshing(true);
    dismissNotification();

    try {
      await handleSetIdSubmit(currentSetId, true);
      // handleSetIdSubmit swallows failures into store error state rather than
      // throwing, so a resolved promise doesn't mean success. Only celebrate
      // when no error was recorded; otherwise the user already saw the failure.
      if (!usePlansStore.getState().error) {
        showNotification('Data refreshed from YouVersion API', 'success');
        setJustRefreshed(true);
        if (refreshConfirmTimeoutRef.current) clearTimeout(refreshConfirmTimeoutRef.current);
        refreshConfirmTimeoutRef.current = setTimeout(() => setJustRefreshed(false), REFRESH_CONFIRM_MS);
      }
    } catch (error) {
      showNotification(
        `Failed to refresh: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'error'
      );
    } finally {
      setIsRefreshing(false);
    }
  }, [currentSetId, dismissNotification, handleSetIdSubmit, showNotification]);

  return (
    <div className="yv-page-stack">
      <PageHero
        eyebrow={t('heroEyebrow')}
        title={t('heroTitle')}
      />

      <StepSection
        step={1}
        title={t('step1Title')}
        hint={t('step1Hint')}
        active={!collectionsData}
        className="relative z-10"
      >
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
          <section>
            <SetIdInput
              onSubmit={handleSetIdSubmit}
              loading={storeLoading}
              recentCollections={recentlyUsed}
              userCollections={userCollections}
              masterCollections={masterCollections}
            />
          </section>
          <section className="yv-panel-muted p-4">
            <div className="mb-3">
              <p className="text-sm font-semibold text-charcoal">{t('savedCollectionsHeading')}</p>
              <p className="mt-1 text-sm text-muted">
                {t('savedCollectionsDescription')}
              </p>
            </div>
            <SavedCollections
              userId={user.uid}
              collections={userCollections}
              onSelect={(setId) => {
                void handleSetIdSubmit(setId);
              }}
              deleteCollection={deleteUserCollection}
              addCollection={addUserCollection}
              updateCollection={updateUserCollection}
              fetchCollectionInfo={fetchCollectionInfo}
              addDiscoveredCollection={addDiscoveredCollection}
            />
          </section>
        </div>
      </StepSection>

      <div className="space-y-6">
          {showBackgroundToast && (
            <div
              className="yv-toast-in fixed bottom-4 start-4 z-50 yv-banner yv-banner-info"
              role="status"
            >
              <svg
                className="h-4 w-4 animate-spin shrink-0"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              <span className="yv-dots">{t('backgroundLoadingToast')}</span>
            </div>
          )}

          {notification && (
            <div
              // Remount per notification so the drain animation restarts from full width
              key={notification.id}
              className={`yv-rise-in yv-banner yv-banner-animated justify-between ${
                notification.type === 'error'
                  ? 'yv-banner-error'
                  : 'yv-banner-success'
              }`}
              role="alert"
            >
              <span>{notification.message}</span>
              <div className="flex items-center gap-2">
                {notification.canSave && !isCurrentCollectionSaved && (
                  <button
                    type="button"
                    className="yv-button-secondary !px-3 !py-2 text-xs"
                    onClick={() => {
                      void handleSaveCurrentCollection();
                    }}
                  >
                    {t('addToMyList')}
                  </button>
                )}
                <button
                  type="button"
                  className="inline-flex shrink-0 rounded-full p-2 hover:bg-black/10"
                  onClick={dismissNotification}
                  aria-label={t('dismissNotification')}
                >
                  <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>
              </div>
              <span
                className="yv-notif-progress"
                style={{
                  animationDuration: `${notification.canSave ? NOTIFICATION_SAVE_DISMISS_MS : NOTIFICATION_DISMISS_MS}ms`,
                }}
                aria-hidden="true"
              />
            </div>
          )}

          {storeError && (
            <div className="yv-rise-in yv-banner yv-banner-error justify-between">
              <span>
                <strong>{t('errorPrefix')}</strong> {storeError}
              </span>
              <button
                type="button"
                className="inline-flex shrink-0 rounded-full p-2 hover:bg-black/10"
                onClick={() => setError(null)}
                aria-label={t('dismissError')}
              >
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            </div>
          )}

          {showCollectionsSkeleton && !collectionsData && <CollectionsSectionSkeleton />}

          {collectionsData && (
            <>
              <StepSection
                step={2}
                title={t('step2Title')}
                hint={t('step2Hint')}
              >
                <LanguageFilter
                  allLanguages={collectionsData.collections.map((collection) => collection.language)}
                  selectedLanguages={selectedLanguages}
                  onFilterChange={handleLanguageFilterChange}
                  languageSets={languageData?.language_sets}
                  displayMode={languageDisplayMode}
                  onDisplayModeChange={setLanguageDisplayMode}
                />
              </StepSection>

              <StepSection
                step={3}
                id={RESULTS_SECTION_ID}
                title={t('step3Title', { slug: collectionDisplayTitle(collectionsData.slug, collectionsData.set_id) })}
                hint={selectedLanguages.length === 0 ? t('step3HintNoLanguage') : undefined}
                active
                actions={
                  <>
                    <ResultsViewSwitch
                      viewMode={viewMode}
                      onChange={(mode) => {
                        if (mode === 'plans') {
                          void handleViewPlans();
                        } else {
                          setViewMode('collections');
                        }
                      }}
                      collectionsCount={selectedLanguages.length}
                      plansCount={totalPlansLoaded}
                      plansDisabled={selectedLanguages.length === 0}
                      plansLoading={totalPlansLoaded === 0 && backgroundLoading}
                    />
                    <div className="flex flex-col items-end gap-1">
                      <button
                        type="button"
                        onClick={handleRefreshData}
                        disabled={isRefreshing || storeLoading}
                        className="yv-button-secondary"
                      >
                        {justRefreshed ? (
                          <svg className="yv-pop h-4 w-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                          </svg>
                        ) : (
                          <svg
                            className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`}
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth="2"
                              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                            />
                          </svg>
                        )}
                        {justRefreshed ? t('refreshedButton') : isRefreshing ? t('refreshingButton') : t('refreshButton')}
                      </button>
                      <span className="yv-subtle text-xs">{t('refreshBypassHint')}</span>
                    </div>
                  </>
                }
              >
                {viewMode === 'collections' && (
                  <>
                    {showCollectionsSkeleton ? (
                      <CollectionsSectionSkeleton />
                    ) : (
                      <div key="collections" className="yv-rise-in">
                        <CollectionsList
                          collections={collectionsData.collections.filter((collection) =>
                            selectedLanguages.includes(collection.language)
                          )}
                          slug={collectionsData.slug}
                          cassiUrl={collectionsData.cassi_url}
                          setId={collectionsData.set_id}
                          user={user}
                          displayMode={languageDisplayMode}
                        />
                      </div>
                    )}
                  </>
                )}

                {viewMode === 'plans' && (
                  <>
                    {showPlansSkeleton && (!plansData || plansData.set_id !== collectionsData.set_id) ? (
                      <PlansSectionSkeleton />
                    ) : plansData && plansData.set_id === collectionsData.set_id ? (
                      <div key="plans" className="yv-rise-in">
                        <PlansList
                          plansByLanguage={plansData.plans_by_language}
                          selectedLanguages={selectedLanguages}
                          displayMode={languageDisplayMode}
                          user={user}
                          slug={collectionsData.slug}
                          setId={collectionsData.set_id}
                        />
                      </div>
                    ) : null}
                  </>
                )}
              </StepSection>
            </>
          )}
      </div>
    </div>
  );
}
