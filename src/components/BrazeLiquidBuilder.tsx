'use client';

import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { useMasterCollections } from '@/hooks/use-master-collections';
import { CATEGORY_LABELS, selectMergedCollections } from '@/lib/data/collections';
import { useCurrentOrigin } from '@/lib/hooks/use-current-origin';
import { ENDPOINTS } from '@/lib/data/braze-endpoints';
import { buildUrl, buildGetSnippet, buildPostSnippet, buildMultiSetSnippet } from '@/lib/utils/braze-liquid';
import { Toggle } from '@/components/Toggle';

const DEFAULT_BASE_URL = 'https://wayfinder.youversion.com';

export default function BrazeLiquidBuilder() {
  const t = useTranslations('braze');
  const tBL = useTranslations('brazeLiquid');
  const tPlans = useTranslations('plans');
  const tCommon = useTranslations('common');
  const baseUrl = useCurrentOrigin(DEFAULT_BASE_URL);
  const [selectedEndpointId, setSelectedEndpointId] = useState(ENDPOINTS[0].id);
  const [paramValues, setParamValues] = useState<Record<string, string>>({});
  const [saveVarName, setSaveVarName] = useState(ENDPOINTS[0].defaultSaveVar);
  const [multiSetMode, setMultiSetMode] = useState(false);
  const [setIds, setSetIds] = useState<string[]>([]);
  const [setIdInput, setSetIdInput] = useState('');
  const [postBodyValues, setPostBodyValues] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);
  const copyResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyResetTimerRef.current) clearTimeout(copyResetTimerRef.current);
    };
  }, []);

  const endpoint = ENDPOINTS.find((e) => e.id === selectedEndpointId)!;

  // Master collections provide the set ID → title mapping. React Query
  // refetches on mount/focus, so this stays fresh without a manual reload.
  const { discovered } = useMasterCollections();

  const allCollections = useMemo(() => selectMergedCollections(discovered), [discovered]);
  const titleById = useMemo(
    () => new Map(allCollections.map((c) => [String(c.id), c.title])),
    [allCollections],
  );

  const handleEndpointChange = useCallback(
    (id: string) => {
      const ep = ENDPOINTS.find((e) => e.id === id)!;
      setSelectedEndpointId(id);
      setSaveVarName(ep.defaultSaveVar);
      setParamValues({});
      setMultiSetMode(false);
      setSetIds([]);
      setSetIdInput('');
      setPostBodyValues({});
    },
    [],
  );

  const handleParamChange = useCallback((name: string, value: string) => {
    setParamValues((prev) => ({ ...prev, [name]: value }));
  }, []);

  const handlePostBodyChange = useCallback((name: string, value: string) => {
    setPostBodyValues((prev) => ({ ...prev, [name]: value }));
  }, []);

  const addSetId = useCallback(() => {
    const trimmed = setIdInput.trim();
    if (trimmed && !setIds.includes(trimmed)) {
      setSetIds((prev) => [...prev, trimmed]);
    }
    setSetIdInput('');
  }, [setIdInput, setIds]);

  const removeSetId = useCallback((sid: string) => {
    setSetIds((prev) => prev.filter((s) => s !== sid));
  }, []);

  const generatedSnippet = (() => {
    if (multiSetMode && endpoint.isMultiSetCapable) {
      return buildMultiSetSnippet(endpoint, paramValues, setIds, titleById, baseUrl);
    }
    if (endpoint.isPost) {
      const url = baseUrl + endpoint.urlTemplate;
      return buildPostSnippet(url, saveVarName, postBodyValues);
    }
    const url = buildUrl(endpoint, paramValues, baseUrl);
    return buildGetSnippet(url, saveVarName);
  })();

  function handleCopy() {
    navigator.clipboard.writeText(generatedSnippet).then(() => {
      setCopied(true);
      if (copyResetTimerRef.current) clearTimeout(copyResetTimerRef.current);
      copyResetTimerRef.current = setTimeout(() => setCopied(false), 2000);
    });
  }

  // Grouped <optgroup> options for all set ID dropdowns.
  // Category labels come from the plans.collectionCategories catalog (L11).
  const setIdOptions = (
    <>
      <option value="">{tBL('setIdSelectDefault')}</option>
      {(Object.keys(CATEGORY_LABELS) as Array<keyof typeof CATEGORY_LABELS>).map((cat) => {
        const opts = allCollections.filter((c) => c.category === cat);
        if (opts.length === 0) return null;
        const catLabel = tPlans(`collectionCategories.${cat}` as Parameters<typeof tPlans>[0]);
        return (
          <optgroup key={cat} label={catLabel}>
            {opts.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.title} ({c.id})
              </option>
            ))}
          </optgroup>
        );
      })}
    </>
  );

  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold tracking-[-0.03em] text-charcoal">{tBL('heading')}</h2>
      <p className="text-sm text-muted">
        {tBL.rich('description', {
          code: (chunks) => <code className="font-mono text-charcoal">{chunks}</code>,
        })}
      </p>

      <div className="rounded-[var(--yv-radius-container)] border border-border bg-cream p-6 space-y-5">
        {/* Endpoint selector */}
        <div className="yv-field">
          <label className="yv-label" htmlFor="endpoint-select">
            {tBL('endpointLabel')}
          </label>
          <select
            id="endpoint-select"
            className="yv-select"
            value={selectedEndpointId}
            onChange={(e) => handleEndpointChange(e.target.value)}
          >
            {ENDPOINTS.map((ep) => (
              <option key={ep.id} value={ep.id}>
                [{ep.method}] {t(`endpoints.${ep.id}.label`)}
              </option>
            ))}
          </select>
          <p className="yv-subtle">{t(`endpoints.${endpoint.id}.description`)}</p>
        </div>

        <div className="yv-divider" />

        {/* Multi-set toggle (plan-in-set only) */}
        {endpoint.isMultiSetCapable && (
          <div className="yv-field">
            <div className="flex items-center gap-3">
              <Toggle
                checked={multiSetMode}
                onChange={() => setMultiSetMode((v) => !v)}
                label={tBL('multiSetModeLabel')}
              />
              <span className="yv-label">{tBL('multiSetModeLabel')}</span>
            </div>
            <p className="yv-subtle">
              {tBL('multiSetModeDesc')}
            </p>
          </div>
        )}

        {/* Path/query params */}
        {endpoint.params
          .filter((p) => !(multiSetMode && p.name === 'setId'))
          .map((param) => (
            <div key={param.name} className="yv-field">
              <label className="yv-label" htmlFor={`param-${param.name}`}>
                {t(`endpoints.${endpoint.id}.params.${param.name}.label`)}
              </label>
              {param.name === 'setId' ? (
                <select
                  id={`param-${param.name}`}
                  className="yv-select"
                  value={paramValues[param.name] ?? ''}
                  onChange={(e) => handleParamChange(param.name, e.target.value)}
                >
                  {setIdOptions}
                </select>
              ) : (
                <input
                  id={`param-${param.name}`}
                  type="text"
                  className="yv-input"
                  placeholder={t(`endpoints.${endpoint.id}.params.${param.name}.placeholder`)}
                  value={paramValues[param.name] ?? ''}
                  onChange={(e) => handleParamChange(param.name, e.target.value)}
                />
              )}
            </div>
          ))}

        {/* Multi-set ID chips */}
        {multiSetMode && endpoint.isMultiSetCapable && (
          <div className="yv-field">
            <label className="yv-label">{tBL('setIdsLabel')}</label>
            {setIds.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-2">
                {setIds.map((sid) => (
                  <span key={sid} className="yv-chip flex items-center gap-1">
                    {titleById.get(sid) ?? sid} ({sid})
                    <button
                      type="button"
                      aria-label={`Remove set ${sid}`}
                      onClick={() => removeSetId(sid)}
                      className="ms-1 text-charcoal hover:opacity-70 leading-none"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <select
                className="yv-select"
                value={setIdInput}
                onChange={(e) => setSetIdInput(e.target.value)}
              >
                {setIdOptions}
              </select>
              <button type="button" onClick={addSetId} className="yv-button-ghost whitespace-nowrap">
                {tBL('addButton')}
              </button>
            </div>
          </div>
        )}

        {/* POST body fields */}
        {endpoint.isPost && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="yv-field">
                <label className="yv-label" htmlFor="post-set-id">
                  {tBL('postSetIdLabel')}
                </label>
                <select
                  id="post-set-id"
                  className="yv-select"
                  value={postBodyValues.set_id ?? ''}
                  onChange={(e) => handlePostBodyChange('set_id', e.target.value)}
                >
                  {setIdOptions}
                </select>
              </div>
              <div className="yv-field">
                <label className="yv-label" htmlFor="post-target-langs">
                  {tBL('postTargetLangsLabel')}
                </label>
                <input
                  id="post-target-langs"
                  type="text"
                  className="yv-input"
                  placeholder={tBL('postTargetLangsPlaceholder')}
                  value={postBodyValues.target_langs ?? ''}
                  onChange={(e) => handlePostBodyChange('target_langs', e.target.value)}
                />
                <p className="yv-subtle">{tBL('postTargetLangsSubtle')}</p>
              </div>
              <div className="yv-field">
                <label className="yv-label" htmlFor="post-plan-limit">
                  {tBL('postPlanLimitLabel')}
                </label>
                <input
                  id="post-plan-limit"
                  type="text"
                  className="yv-input"
                  placeholder="10000"
                  value={postBodyValues.plan_limit ?? ''}
                  onChange={(e) => handlePostBodyChange('plan_limit', e.target.value)}
                />
              </div>
              <div className="yv-field">
                <label className="yv-label" htmlFor="post-plan-array-limit">
                  {tBL('postPlanArrayLimitLabel')}
                </label>
                <input
                  id="post-plan-array-limit"
                  type="text"
                  className="yv-input"
                  placeholder="10000"
                  value={postBodyValues.plan_array_limit ?? ''}
                  onChange={(e) => handlePostBodyChange('plan_array_limit', e.target.value)}
                />
              </div>
            </div>
          </>
        )}

        {/* Save variable name (hidden in multi-set mode) */}
        {!multiSetMode && (
          <div className="yv-field">
            <label className="yv-label" htmlFor="save-var">
              {tBL('saveVarLabel')}
            </label>
            <input
              id="save-var"
              type="text"
              className="yv-input"
              value={saveVarName}
              onChange={(e) => setSaveVarName(e.target.value)}
            />
            <p className="yv-subtle">
              {tBL.rich('saveVarSubtle', {
                code: (chunks) => <code className="font-mono">{chunks}</code>,
                varName: `{{${saveVarName}.field_name}}`,
              })}
            </p>
          </div>
        )}

        <div className="yv-divider" />

        {/* Generated output */}
        <div className="yv-field">
          <div className="flex items-center justify-between gap-3">
            <p className="yv-eyebrow">{tBL('generatedLiquidLabel')}</p>
            <button
              type="button"
              onClick={handleCopy}
              className="yv-button-ghost !px-3 !py-2 text-xs"
            >
              {copied ? tCommon('copied') : tCommon('copy')}
            </button>
          </div>
          <pre className="yv-code rounded-[18px] px-4 py-4 text-xs overflow-x-auto whitespace-pre-wrap break-all">
            {generatedSnippet || tBL('liquidEmptyState')}
          </pre>
        </div>
      </div>
    </section>
  );
}
