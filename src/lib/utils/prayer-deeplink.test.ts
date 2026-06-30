import { describe, expect, test } from 'bun:test';
import { buildPrayerDeeplink } from './prayer-deeplink';

describe('buildPrayerDeeplink', () => {
  test('encodes spaces as %20 not +', () => {
    const result = buildPrayerDeeplink({
      title: 'A Good Friday Prayer',
      description: 'Jesus, I grieve.',
    });
    expect(result).toContain('title=A%20Good%20Friday%20Prayer');
    expect(result).not.toContain('+');
  });

  test('encodes description spaces as %20', () => {
    const result = buildPrayerDeeplink({
      title: 'Test',
      description: 'Line one\n\nLine two',
    });
    expect(result).toContain('description=Line%20one');
    expect(result).toContain('Line%20two');
    expect(result).not.toContain('+');
  });

  test('encodes utm params as %20', () => {
    const result = buildPrayerDeeplink({
      title: 'Test',
      description: 'Body',
      utmMedium: 'push notification',
      utmCampaign: 'Good Friday 2025',
    });
    expect(result).toContain('utm_medium=push%20notification');
    expect(result).toContain('utm_campaign=Good%20Friday%202025');
    expect(result).not.toContain('+');
  });

  test('returns base URL when title and description are empty', () => {
    const result = buildPrayerDeeplink({ title: '', description: '' });
    expect(result).toBe('https://www.bible.com/prayers/add');
  });

  test('includes title and description in query string', () => {
    const result = buildPrayerDeeplink({
      title: 'A Prayer',
      description: 'Amen.',
    });
    expect(result).toMatch(/title=A%20Prayer/);
    expect(result).toMatch(/description=Amen\./);
  });

  test('normalizes CRLF line endings from pasted text', () => {
    const result = buildPrayerDeeplink({
      title: 'Test',
      description: 'Para one\r\n\r\nPara two',
    });
    // \r\n normalized to \n, so spaces still %20
    expect(result).toContain('description=Para%20one');
    expect(result).not.toContain('+');
  });
});
