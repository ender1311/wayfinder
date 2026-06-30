import { describe, expect, test } from 'bun:test';
import { buildUrl, buildGetSnippet, buildPostSnippet, buildMultiSetSnippet } from './braze-liquid';
import type { EndpointDef } from '@/lib/data/braze-endpoints';

// ---------- helpers ----------

function makeEndpoint(overrides: Partial<EndpointDef> = {}): EndpointDef {
  return {
    id: 'test',
    method: 'GET',
    label: 'test',
    description: 'test',
    urlTemplate: '/api/test/{id}',
    params: [{ name: 'id', label: 'ID', placeholder: '42', type: 'path' }],
    defaultSaveVar: 'result',
    ...overrides,
  };
}

const BASE = 'https://example.com';

// ---------- buildUrl ----------

describe('buildUrl', () => {
  test('substitutes path params with provided values', () => {
    const ep = makeEndpoint();
    const url = buildUrl(ep, { id: '99' }, BASE);
    expect(url).toBe('https://example.com/api/test/99');
  });

  test('falls back to placeholder when param value is missing', () => {
    const ep = makeEndpoint();
    const url = buildUrl(ep, {}, BASE);
    expect(url).toBe('https://example.com/api/test/42');
  });

  test('appends query params', () => {
    const ep = makeEndpoint({
      urlTemplate: '/api/version',
      params: [{ name: 'id', label: 'ID', placeholder: '111', type: 'query' }],
    });
    const url = buildUrl(ep, { id: '222' }, BASE);
    expect(url).toBe('https://example.com/api/version?id=222');
  });

  test('combines path and query params', () => {
    const ep = makeEndpoint({
      urlTemplate: '/api/plans/{planId}/details',
      params: [
        { name: 'planId', label: 'Plan', placeholder: 'PID', type: 'path' },
        { name: 'lang', label: 'Lang', placeholder: 'en', type: 'query' },
      ],
    });
    const url = buildUrl(ep, { planId: '5', lang: 'es' }, BASE);
    expect(url).toBe('https://example.com/api/plans/5/details?lang=es');
  });

  test('handles endpoint with no params', () => {
    const ep = makeEndpoint({
      urlTemplate: '/api/languages',
      params: [],
    });
    const url = buildUrl(ep, {}, BASE);
    expect(url).toBe('https://example.com/api/languages');
  });
});

// ---------- buildGetSnippet ----------

describe('buildGetSnippet', () => {
  test('produces correct Liquid connected_content GET block', () => {
    const snippet = buildGetSnippet('https://example.com/api/test/1', 'my_var');
    expect(snippet).toContain('{% connected_content https://example.com/api/test/1');
    expect(snippet).toContain(':method GET');
    expect(snippet).toContain(':content_type application/json');
    expect(snippet).toContain(':save my_var');
    expect(snippet).toContain('%}');
  });
});

// ---------- buildPostSnippet ----------

describe('buildPostSnippet', () => {
  test('produces correct Liquid connected_content POST block', () => {
    const snippet = buildPostSnippet('https://example.com/api/test', 'result', {
      set_id: '5',
    });
    expect(snippet).toContain(':method POST');
    expect(snippet).toContain(':headers {"Content-Type":"application/json"}');
    expect(snippet).toContain(':save result');
    expect(snippet).toContain('%}');
  });

  test('coerces numeric set_id to a number in the body', () => {
    const snippet = buildPostSnippet('https://x.com/api', 'r', { set_id: '7' });
    expect(snippet).toContain('"set_id":7');
  });

  test('keeps Liquid-template set_id as a string', () => {
    const snippet = buildPostSnippet('https://x.com/api', 'r', {
      set_id: '{{custom_attribute.${set}}}',
    });
    expect(snippet).toContain('"set_id":"{{custom_attribute.${set}}}"');
  });

  test('splits target_langs into an array', () => {
    const snippet = buildPostSnippet('https://x.com/api', 'r', {
      target_langs: 'en, es, fr',
    });
    expect(snippet).toContain('"target_langs":["en","es","fr"]');
  });

  test('converts plan_limit and plan_array_limit to numbers', () => {
    const snippet = buildPostSnippet('https://x.com/api', 'r', {
      plan_limit: '500',
      plan_array_limit: '200',
    });
    expect(snippet).toContain('"plan_limit":500');
    expect(snippet).toContain('"plan_array_limit":200');
  });
});

// ---------- buildMultiSetSnippet ----------

describe('buildMultiSetSnippet', () => {
  const multiEp = makeEndpoint({
    id: 'plan-in-set',
    urlTemplate: '/api/braze/plans/{planId}/sets/{setId}',
    params: [
      { name: 'planId', label: 'Plan ID', placeholder: 'PLAN_ID', type: 'path' },
      { name: 'setId', label: 'Set ID', placeholder: '2', type: 'path' },
    ],
    isMultiSetCapable: true,
  });

  test('returns empty string for no set IDs', () => {
    expect(buildMultiSetSnippet(multiEp, {}, [], new Map(), BASE)).toBe('');
  });

  test('generates connected_content blocks for each set ID', () => {
    const snippet = buildMultiSetSnippet(
      multiEp,
      { planId: 'MY_PLAN' },
      ['1', '2'],
      new Map(),
      BASE,
    );
    expect(snippet).toContain(`${BASE}/api/braze/plans/MY_PLAN/sets/1`);
    expect(snippet).toContain(`${BASE}/api/braze/plans/MY_PLAN/sets/2`);
    expect(snippet).toContain(':save plan_set_1');
    expect(snippet).toContain(':save plan_set_2');
  });

  test('generates if/elsif/else conditional block', () => {
    const snippet = buildMultiSetSnippet(
      multiEp,
      { planId: 'P' },
      ['10', '20'],
      new Map(),
      BASE,
    );
    expect(snippet).toContain('{% if plan_set_10.exists %}');
    expect(snippet).toContain('{% elsif plan_set_20.exists %}');
    expect(snippet).toContain('{% else %}');
    expect(snippet).toContain('{% endif %}');
  });

  test('includes set titles in comments when provided', () => {
    const titles = new Map([
      ['10', 'Lent Collection'],
      ['20', 'Easter Collection'],
    ]);
    const snippet = buildMultiSetSnippet(multiEp, { planId: 'P' }, ['10', '20'], titles, BASE);
    expect(snippet).toContain('Plan is in set 10 (Lent Collection)');
    expect(snippet).toContain('Plan is in set 20 (Easter Collection)');
  });

  test('falls back to planId placeholder when param value is missing', () => {
    const snippet = buildMultiSetSnippet(multiEp, {}, ['3'], new Map(), BASE);
    expect(snippet).toContain(`${BASE}/api/braze/plans/PLAN_ID/sets/3`);
  });
});
