import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import postcss from "postcss";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const legacyCompatPlugin = require("../postcss-legacy-browser-compat.cjs");

test("strips `in oklab` from Tailwind v4 gradient positions for Chrome < 111", async () => {
  const input = `
    .bg-gradient-to-br:not(#\\#):not(#\\#):not(#\\#):not(#\\#) {
      --tw-gradient-position: to bottom right in oklab;
      background-image: linear-gradient(var(--tw-gradient-stops));
    }
  `;
  const result = await postcss([legacyCompatPlugin()]).process(input, { from: undefined });
  assert.equal(result.css.includes("in oklab"), false);
  assert.equal(result.css.includes("--tw-gradient-position: to bottom right;"), true);
});

test("extends Tailwind v4 @property fallback @supports for Chrome 75-84", async () => {
  const input = `
    @supports (((-webkit-hyphens:none)) and (not (margin-trim:inline))) or ((-moz-orient:inline) and (not (color:rgb(from red r g b)))) {
      *, :before, :after { --tw-border-style: solid; --tw-shadow: 0 0 #0000; }
    }
  `;
  const result = await postcss([legacyCompatPlugin()]).process(input, { from: undefined });
  assert.equal(result.css.includes("not (content-visibility: auto)"), true);
});

test("unwraps :where() on space-y and divide-y while keeping child utility specificity lower", async () => {
  const input = `
    :where(.space-y-4>:not(:last-child)):not(#\\#):not(#\\#):not(#\\#):not(#\\#) {
      margin-bottom: 1rem;
    }
    .group-hover\\:scale-105:is(:where(.group):hover *):not(#\\#):not(#\\#):not(#\\#):not(#\\#) {
      --tw-scale-x: 105%;
      --tw-scale-y: 105%;
      scale: var(--tw-scale-x) var(--tw-scale-y);
    }
    .academic-print :is(td,th) { padding: 4px; }
  `;
  const result = await postcss([legacyCompatPlugin()]).process(input, { from: undefined });
  assert.equal(result.css.includes(":where("), false);
  assert.equal(result.css.includes(":is("), false);
  assert.equal(
    result.css.includes(".space-y-4>:not(:last-child):not(#\\#):not(#\\#):not(#\\#)"),
    true
  );
  // Ensure one :not(#\#) was dropped (3 instead of 4) so child `mb-0` (4 IDs) still wins
  assert.equal(
    result.css.includes(".space-y-4>:not(:last-child):not(#\\#):not(#\\#):not(#\\#):not(#\\#)"),
    false
  );
  assert.equal(result.css.includes(".group:hover .group-hover\\:scale-105"), true);
  assert.equal(result.css.includes(".academic-print td,.academic-print th"), true);
  assert.equal(result.css.includes("@supports not (translate: 0)"), true);
  assert.equal(result.css.includes("transform: scale(1.05, 1.05)"), true);
});

test("prepends vh fallback before dvh/svh/lvh units and emits translate transform fallback", async () => {
  const input = `
    .max-h-box { max-height: calc(100dvh - 62px); }
    .-translate-x-1\\/2 {
      --tw-translate-x: -50%;
      translate: var(--tw-translate-x) var(--tw-translate-y);
    }
  `;
  const result = await postcss([legacyCompatPlugin()]).process(input, { from: undefined });
  assert.equal(
    result.css.includes("max-height: calc(100vh - 62px);"),
    true
  );
  assert.equal(
    result.css.includes("max-height: calc(100dvh - 62px);"),
    true
  );
  assert.equal(
    result.css.includes("transform: translate(var(--tw-translate-x, 0), var(--tw-translate-y, 0))"),
    true
  );
});

test("compiled .next CSS chunks (when built) have zero @layer, zero range media queries, zero gradient oklab, and zero :where/:is", () => {
  const chunksDir = path.join(process.cwd(), ".next", "static", "chunks");
  if (!fs.existsSync(chunksDir)) return;
  const cssFiles = fs.readdirSync(chunksDir).filter((f) => f.endsWith(".css"));
  assert.ok(cssFiles.length > 0, "Expected at least one compiled CSS chunk");

  for (const file of cssFiles) {
    const css = fs.readFileSync(path.join(chunksDir, file), "utf8");
    assert.equal(/@layer\b/.test(css), false, `${file} must not contain @layer`);
    assert.equal(
      /@media[^{]*width\s*[<>]=?/.test(css),
      false,
      `${file} must not contain media query range syntax`
    );
    assert.equal(
      /--tw-gradient-position:[^;}]*in oklab/i.test(css),
      false,
      `${file} must not contain 'in oklab' in gradient positions`
    );
    assert.equal(/:where\(/.test(css), false, `${file} must not contain :where()`);
    assert.equal(/:is\(/.test(css), false, `${file} must not contain :is()`);
    // Guard against circular font CSS variables (--font-sans: var(--font-sans)) when @layer is unwrapped
    assert.equal(
      /--font-sans\s*:\s*var\(--font-sans\)/i.test(css),
      false,
      `${file} must not have circular --font-sans self-reference`
    );
    assert.equal(
      /--font-heading\s*:\s*var\(--font-heading\)/i.test(css),
      false,
      `${file} must not have circular --font-heading self-reference`
    );
    // Standalone component CSS (AcademicCalendar.css, TimetableGrid.css) must outrank Tailwind's
    // unwrapped `@layer base` reset (`:not(#\#):not(#\#)` = 2 IDs) with 3 IDs (`:not(#\#):not(#\#):not(#\#)`).
    if (css.includes(".academic-head") || css.includes(".emphss-tt-root")) {
      assert.equal(
        css.includes(":not(#\\#):not(#\\#):not(#\\#)"),
        true,
        `${file} component styles must have 3-ID specificity boost above Tailwind base reset`
      );
    }
  }
});
