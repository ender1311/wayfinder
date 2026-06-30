import { describe, expect, test } from 'bun:test';
import { resolveInventoryUrl, filterDeeplinks } from './inventory';
import type { DeeplinkEntry } from '@/lib/data/deeplink-inventory-data';

const ENTRY_NO_PARAMS: DeeplinkEntry = {
  id: 'test-no-params',
  category: 'Test',
  label: 'Prayer View',
  description: 'Opens prayer view',
  urlTemplate: 'https://www.bible.com/prayer',
  scheme: 'HTTP(S)',
  sources: ['Push'],
  requiredParams: [],
  optionalParams: [],
  verification: 'Not Verified',
};

const ENTRY_REQUIRED: DeeplinkEntry = {
  id: 'test-required',
  category: 'Test',
  label: 'Specific Plan',
  description: 'Opens a reading plan',
  urlTemplate: 'https://www.bible.com/reading-plans/{PLAN_ID}',
  scheme: 'HTTP(S)',
  sources: ['Push'],
  requiredParams: [{ key: 'PLAN_ID', label: 'Plan ID', type: 'text', required: true }],
  optionalParams: [],
  verification: 'Not Verified',
};

const ENTRY_OPTIONAL: DeeplinkEntry = {
  id: 'test-optional',
  category: 'Test',
  label: 'Bible Search',
  description: 'Search the Bible',
  urlTemplate: 'https://www.bible.com/search/bible',
  scheme: 'HTTP(S)',
  sources: ['Push'],
  requiredParams: [],
  optionalParams: [{ key: 'query', label: 'Search Query', type: 'text', required: false }],
  verification: 'Not Verified',
};

const ENTRY_CHANNEL: DeeplinkEntry = {
  id: 'test-channel',
  category: 'Test',
  label: 'Audio Bible',
  description: 'Audio Bible',
  urlTemplate: 'https://www.bible.com/bible/{version_id}/{USFM}?audio=true',
  channelVariants: {
    push: 'https://www.bible.com/bible/{version_id}/{USFM}?audio=true',
    'in-app': 'https://www.bible.com/bible/{version_id}/{USFM}?audio=true',
    email: 'https://www.bible.com/bible/{version_id}/{USFM}?audio=true&suppress_branch_meta=true',
  },
  scheme: 'HTTP(S)',
  sources: ['Push', 'In-App', 'Email'],
  requiredParams: [{ key: 'version_id', label: 'Version', type: 'text', required: true }],
  optionalParams: [],
  verification: 'Not Verified',
};

const SEARCH_ENTRIES: DeeplinkEntry[] = [
  { ...ENTRY_NO_PARAMS, label: 'Prayer', category: 'Prayer' },
  { ...ENTRY_REQUIRED, label: 'Reading Plan', category: 'Reading Plans' },
];

describe('resolveInventoryUrl', () => {
  test('returns template unchanged when no params', () => {
    expect(resolveInventoryUrl(ENTRY_NO_PARAMS, {}, 'push')).toBe(
      'https://www.bible.com/prayer',
    );
  });

  test('substitutes required param in path', () => {
    expect(resolveInventoryUrl(ENTRY_REQUIRED, { PLAN_ID: '12345' }, 'push')).toBe(
      'https://www.bible.com/reading-plans/12345',
    );
  });

  test('leaves {KEY} literal when required param is empty', () => {
    expect(resolveInventoryUrl(ENTRY_REQUIRED, { PLAN_ID: '' }, 'push')).toBe(
      'https://www.bible.com/reading-plans/{PLAN_ID}',
    );
  });

  test('appends non-empty optional param as query string', () => {
    expect(resolveInventoryUrl(ENTRY_OPTIONAL, { query: 'grace' }, 'push')).toBe(
      'https://www.bible.com/search/bible?query=grace',
    );
  });

  test('omits empty optional param from URL', () => {
    expect(resolveInventoryUrl(ENTRY_OPTIONAL, { query: '' }, 'push')).toBe(
      'https://www.bible.com/search/bible',
    );
  });

  test('uses channel variant when channel has a variant', () => {
    expect(
      resolveInventoryUrl(ENTRY_CHANNEL, { version_id: '1', USFM: 'JHN.3.16' }, 'email'),
    ).toBe(
      'https://www.bible.com/bible/1/JHN.3.16?audio=true&suppress_branch_meta=true',
    );
  });

  test('uses base urlTemplate when channel has no variant defined', () => {
    expect(
      resolveInventoryUrl(ENTRY_CHANNEL, { version_id: '1', USFM: 'JHN.3.16' }, 'push'),
    ).toBe('https://www.bible.com/bible/1/JHN.3.16?audio=true');
  });
});

describe('filterDeeplinks', () => {
  test('returns all entries for empty query', () => {
    expect(filterDeeplinks(SEARCH_ENTRIES, '')).toEqual(SEARCH_ENTRIES);
  });

  test('matches on label case-insensitively', () => {
    expect(filterDeeplinks(SEARCH_ENTRIES, 'prayer')).toHaveLength(1);
    expect(filterDeeplinks(SEARCH_ENTRIES, 'PRAYER')).toHaveLength(1);
  });

  test('matches on category', () => {
    expect(filterDeeplinks(SEARCH_ENTRIES, 'reading plans')).toHaveLength(1);
  });

  test('returns empty array when no match', () => {
    expect(filterDeeplinks(SEARCH_ENTRIES, 'xyzzy')).toHaveLength(0);
  });
});
