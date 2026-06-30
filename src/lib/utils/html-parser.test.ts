import { describe, expect, test } from 'bun:test';
import { extractPrayerText } from './html-parser';

describe('extractPrayerText', () => {
  test('strips basic HTML tags', () => {
    expect(extractPrayerText('<p>Hello world</p>')).toBe('Hello world');
  });

  test('handles nested tags', () => {
    expect(extractPrayerText('<p><strong>Bold</strong> and <em>italic</em></p>')).toBe(
      'Bold and italic',
    );
  });

  test('decodes &amp; entity', () => {
    expect(extractPrayerText('<p>Tom &amp; Jerry</p>')).toBe('Tom & Jerry');
  });

  test('decodes &lt; and &gt; entities', () => {
    expect(extractPrayerText('<p>1 &lt; 2 &gt; 0</p>')).toBe('1 < 2 > 0');
  });

  test('decodes &quot; entity', () => {
    expect(extractPrayerText('<p>He said &quot;hello&quot;</p>')).toBe('He said "hello"');
  });

  test('decodes &apos; entity', () => {
    expect(extractPrayerText("<p>It&apos;s fine</p>")).toBe("It's fine");
  });

  test('decodes hex numeric entities (&#x...;)', () => {
    expect(extractPrayerText('<p>&#x26; &#x3C;</p>')).toBe('& <');
  });

  test('decodes decimal numeric entities (&#...;)', () => {
    expect(extractPrayerText('<p>&#38; &#60;</p>')).toBe('& <');
  });

  test('converts list items to dashes', () => {
    expect(extractPrayerText('<ul><li>One</li><li>Two</li></ul>')).toBe('- One\n\n- Two');
  });

  test('converts <br> to line breaks within a paragraph', () => {
    expect(extractPrayerText('<p>Line one<br>Line two</p>')).toBe('Line one Line two');
  });

  test('converts self-closing <br /> to line breaks', () => {
    expect(extractPrayerText('<p>A<br />B</p>')).toBe('A B');
  });

  test('returns empty string for empty input', () => {
    expect(extractPrayerText('')).toBe('');
  });

  test('returns empty string for whitespace-only input', () => {
    expect(extractPrayerText('   ')).toBe('');
  });

  test('returns empty string for null/undefined coerced input', () => {
    expect(extractPrayerText(null as unknown as string)).toBe('');
    expect(extractPrayerText(undefined as unknown as string)).toBe('');
  });

  test('handles multiple paragraphs', () => {
    const html = '<p>First paragraph</p><p>Second paragraph</p><p>Third paragraph</p>';
    expect(extractPrayerText(html)).toBe(
      'First paragraph\n\nSecond paragraph\n\nThird paragraph',
    );
  });

  test('collapses &nbsp; into regular spaces', () => {
    expect(extractPrayerText('<p>hello&nbsp;world</p>')).toBe('hello world');
  });

  test('handles mixed block-level elements', () => {
    const html = '<h1>Title</h1><p>Body</p><div>Footer</div>';
    expect(extractPrayerText(html)).toBe('Title\n\nBody\n\nFooter');
  });
});
