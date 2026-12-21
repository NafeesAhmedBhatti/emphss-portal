import assert from "node:assert/strict";
import test from "node:test";
import jsQR from "jsqr";
import { generateQrSvgDataUrl } from "../src/lib/qr-code.ts";

// Rasterize the generated SVG modules, then use an independent QR reader.
function scan(text) {
  const svg = decodeURIComponent(generateQrSvgDataUrl(text));
  const modules = Number(svg.match(/viewBox="0 0 (\d+)/)[1]);
  const scale = 5;
  const side = modules * scale;
  const rgba = new Uint8ClampedArray(side * side * 4).fill(255);
  for (const [, x, y] of svg.matchAll(/M(\d+),(\d+)h1v1h-1z/g)) {
    assert.ok(x >= 4 && y >= 4 && x < modules - 4 && y < modules - 4);
    for (let r = 0; r < scale; r++) {
      for (let c = 0; c < scale; c++) {
        const pos = ((y * scale + r) * side + x * scale + c) * 4;
        rgba.fill(0, pos, pos + 3);
      }
    }
  }
  return jsQR(rgba, side, side)?.data;
}

for (const size of [204, 205, 270, 271, 272, 384]) {
  test(`keeps the last field in a ${size}-byte ID card`, () => {
    const ending = "\nMobile Number: 0000000000";
    const payload = "ID: TEST\nName: ".padEnd(size - ending.length, "A") + ending;
    assert.equal(scan(payload), payload);
  });
}

test("preserves long multilingual names and the final report field", () => {
  const text = "Student: " + "\u092a\u0930\u0940\u0915\u094d\u0937\u0923 \u0627\u062e\u062a\u0628\u0627\u0631 ".repeat(10) + "\nGrade: A | Result: Pass";
  assert.equal(scan(text), text);
});

test("rejects overflow instead of generating a partial card", () => {
  assert.ok(generateQrSvgDataUrl("a".repeat(2953)));
  assert.equal(generateQrSvgDataUrl("a".repeat(2954)), "");
});
