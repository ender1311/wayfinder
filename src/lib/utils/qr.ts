import QRCode from "qrcode";

export const DEFAULT_QR_SIZE = 128;
const PNG_EXPORT_SCALE = 4;
const PNG_BACKGROUND_COLOR = "#ffffff";

/**
 * Generate a QR code as an SVG string
 * @param url - The URL to encode in the QR code
 * @param width - Optional width in pixels (default: DEFAULT_QR_SIZE)
 * @returns Promise resolving to SVG string
 */
export async function generateQrSvg(
  url: string,
  width: number = DEFAULT_QR_SIZE,
): Promise<string> {
  if (!url) {
    return "";
  }

  try {
    return await QRCode.toString(url, { type: "svg", width });
  } catch (error) {
    console.warn("[qr] failed to generate SVG", {
      urlLength: url.length,
      width,
      error,
    });
    return "";
  }
}

/**
 * Download the QR code from a container element as a PNG file
 * @param container - The HTML element containing the SVG QR code
 * @param filename - Optional filename (default: 'qr-code.png')
 */
export function downloadQrAsPng(
  container: HTMLElement,
  filename: string = "qr-code.png",
): void {
  const scale = PNG_EXPORT_SCALE;
  const svg = container.querySelector("svg");
  if (!svg) return;

  const serializer = new XMLSerializer();
  const svgString = serializer.serializeToString(svg);
  const svgBlob = new Blob([svgString], {
    type: "image/svg+xml;charset=utf-8",
  });
  const url = URL.createObjectURL(svgBlob);
  const image = new Image();

  image.onload = () => {
    // The image is fully decoded once onload fires, so the source object URL
    // can be released immediately. Doing it here (rather than at the end)
    // guarantees release even on the early return below when ctx is null.
    URL.revokeObjectURL(url);

    const width = image.width * scale;
    const height = image.height * scale;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = PNG_BACKGROUND_COLOR;
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, 0, 0, width, height);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const pngUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = pngUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(pngUrl);
    }, "image/png");
  };

  // If the SVG can't be decoded, still release the object URL to avoid a leak.
  image.onerror = () => {
    URL.revokeObjectURL(url);
    console.warn("[qr] failed to load SVG image for PNG export");
  };

  image.src = url;
}
