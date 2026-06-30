import { afterEach, describe, expect, test, spyOn } from 'bun:test';
import { downloadQrAsPng, generateQrSvg } from './qr';

describe('generateQrSvg', () => {
  test('returns empty string for empty url', async () => {
    const result = await generateQrSvg('');
    expect(result).toBe('');
  });

  test('returns SVG markup for a valid url', async () => {
    const svg = await generateQrSvg('https://example.com');
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('</svg>');
  });

  test('respects custom width', async () => {
    const svg = await generateQrSvg('https://example.com', 256);
    expect(svg).toContain('width="256"');
  });

  test('logs with module prefix and returns empty string when encoding fails', async () => {
    // Use a string that exceeds QR code v40 byte capacity for L error correction (~2953 bytes)
    const oversize = 'a'.repeat(5000);
    const warnSpy = spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const result = await generateQrSvg(oversize);
      expect(result).toBe('');
      expect(warnSpy).toHaveBeenCalled();
      const firstCall = warnSpy.mock.calls[0];
      expect(String(firstCall?.[0] ?? '')).toContain('[qr]');
    } finally {
      warnSpy.mockRestore();
    }
  });
});

describe('downloadQrAsPng object URL lifecycle', () => {
  const origCreate = URL.createObjectURL;
  const origRevoke = URL.revokeObjectURL;
  const OrigImage = globalThis.Image;

  afterEach(() => {
    URL.createObjectURL = origCreate;
    URL.revokeObjectURL = origRevoke;
    globalThis.Image = OrigImage;
  });

  test('revokes the SVG object URL when the image fails to load', () => {
    const created: string[] = [];
    const revoked: string[] = [];
    URL.createObjectURL = (() => {
      const u = `blob:svg-${created.length}`;
      created.push(u);
      return u;
    }) as typeof URL.createObjectURL;
    URL.revokeObjectURL = ((u: string) => {
      revoked.push(u);
    }) as typeof URL.revokeObjectURL;

    const instance: {
      onload: (() => void) | null;
      onerror: ((e: unknown) => void) | null;
      width: number;
      height: number;
      src: string;
    } = { onload: null, onerror: null, width: 10, height: 10, src: '' };
    globalThis.Image = function FakeImage() {
      return instance;
    } as unknown as typeof Image;

    const container = document.createElement('div');
    container.innerHTML =
      "<svg xmlns='http://www.w3.org/2000/svg' width='10' height='10'></svg>";

    downloadQrAsPng(container, 'test.png');

    expect(created.length).toBe(1);

    // Simulate the browser failing to decode the SVG. A leak-free implementation
    // installs an onerror handler that revokes the source object URL.
    if (typeof instance.onerror === 'function') {
      instance.onerror(new Event('error'));
    }

    expect(revoked).toContain(created[0]);
  });
});
