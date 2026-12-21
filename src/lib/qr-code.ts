import { encode } from "uqr";

// Maximum byte-mode payload at version 40-L. Never emit a partial record.
const MAX_QR_BYTES = 2953;

export function generateQrSvgDataUrl(text: string): string {
  const bytes = new TextEncoder().encode(text);
  if (!bytes.length || bytes.length > MAX_QR_BYTES) return "";

  // Select the symbol size and mask from the full UTF-8 payload. The four
  // white modules around the symbol must survive preview, PNG and print.
  const { data, size } = encode(Array.from(bytes), {
    ecc: "L",
    border: 4,
    boostEcc: false,
  });
  let path = "";
  for (const [y, row] of data.entries()) {
    for (const [x, dark] of row.entries()) {
      if (dark) path += `M${x},${y}h1v1h-1z`;
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size * 10}" height="${size * 10}" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#FFFFFF"/><path d="${path}" fill="#0F2942"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
