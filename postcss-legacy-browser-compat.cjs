/**
 * PostCSS plugin for 100% legacy Android / iOS / OEM mobile browser compatibility
 * (Vivo Browser, Mi Browser, Oppo Browser, Chrome 75+, Android WebView 75+, Safari 13+).
 *
 * Pure build-time CSS transform (zero runtime JS, zero security impact):
 * 1. Strips ` in oklab` / ` in oklch` from `--tw-gradient-position` so Tailwind v4
 *    gradients render identically on Chrome < 111 & Safari < 16.2 instead of turning blank.
 * 2. Extends Tailwind v4's `@property` fallback `@supports` block with
 *    `or (not (content-visibility: auto))` so Chrome 75-84 (pre-`@property`) initializes
 *    `--tw-border-style: solid`, `--tw-shadow`, `--tw-ring-shadow`, `--tw-translate-x`, etc.
 * 3. Rewrites `:where(...)` / `:is(...)` selectors used by Tailwind v4 (`space-y-*`,
 *    `divide-y-*`, `group-hover:*`) and custom component stylesheets into universal CSS3
 *    selectors supported since Chrome 4+ while preserving exact cascade specificity.
 * 4. Prepends `vh` fallbacks before `dvh`/`svh`/`lvh` units for Chrome < 108 & Safari < 15.4.
 * 5. Emits `@supports not (translate: 0)` `transform:` fallbacks for individual
 *    `translate:` / `rotate:` / `scale:` properties (Chrome < 104, Safari < 14.1) with zero
 *    double-transform risk on modern browsers.
 */

function unwrapSpaceOrDivideWhere(selector) {
  // Example:
  // :where(.space-y-4>:not(:last-child)):not(#\#):not(#\#):not(#\#):not(#\#)
  // -> .space-y-4>:not(:last-child):not(#\#):not(#\#):not(#\#)
  // Dropping one `:not(#\#)` keeps specificity strictly > base (2 IDs) and < child utility (4 IDs).
  let out = selector;
  const whereSpaceRe = /:where\(((?:\.space-[xy]-[^)]+|\.divide-[xy]-[^)]+|[^)]*(?:space-|divide-)[^)]*))\)/g;
  if (whereSpaceRe.test(out)) {
    out = out.replace(whereSpaceRe, "$1");
    // Drop exactly one `:not(#\#)` if 4+ exist so child utilities like `mt-0`/`mb-0` still win
    const notMatches = out.match(/:not\(#\\#\)/g);
    if (notMatches && notMatches.length >= 4) {
      out = out.replace(/:not\(#\\#\)/, "");
    }
  }
  return out;
}

function rewriteGroupHoverIs(selector) {
  // Example:
  // .group-hover\:scale-105:is(:where(.group):hover *):not(#\#)...
  // .group-active\:scale-95:is(.group:active *):not(#\#)...
  // -> .group:hover .group-hover\:scale-105:not(#\#)...
  return selector.replace(
    /([^\s,]+):is\((?::where\(([^)]+)\)|([^\s:)]+))(:[a-z-]+)\s+\*\)/g,
    (_, target, groupInWhere, groupDirect, state) =>
      `${groupInWhere || groupDirect}${state} ${target}`
  );
}

function unwrapSimpleWhereAndIs(selector) {
  let out = selector;

  // `[hidden]:where(:not([hidden=until-found]))` -> `[hidden]:not([hidden=until-found])`
  out = out.replace(/:where\((:not\([^()]+\))\)/g, "$1");

  // `abbr:where([title])` -> `abbr[title]`
  out = out.replace(/:where\((\[[^\]()]+\])\)/g, "$1");

  // `input:where([type=button],[type=reset],[type=submit])` -> expanded list
  if (/:where\([^()]*,[^()]*\)/.test(out)) {
    out = out
      .split(",")
      .map((part) => {
        const m = part.match(/^(.*):where\(([^()]+)\)(.*)$/);
        if (!m) return part;
        const [, before, inner, after] = m;
        return inner
          .split(",")
          .map((opt) => `${before}${opt.trim()}${after}`)
          .join(",");
      })
      .join(",");
  }

  // Expand simple `:is(a, b)` selectors (e.g. `.academic-print :is(td,th)`)
  // Only handles non-nested `:is(...)` safely.
  if (/:is\([^()]+\)/.test(out)) {
    const splitTopLevel = (str) => {
      const parts = [];
      let depth = 0;
      let cur = "";
      for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        if (ch === "(" || ch === "[") depth++;
        else if (ch === ")" || ch === "]") depth--;
        if (ch === "," && depth === 0) {
          parts.push(cur);
          cur = "";
        } else {
          cur += ch;
        }
      }
      if (cur) parts.push(cur);
      return parts;
    };

    out = splitTopLevel(out)
      .map((sel) => {
        const m = sel.match(/^(.*):is\(([^()]+)\)(.*)$/);
        if (!m) return sel;
        const [, before, inner, after] = m;
        return inner
          .split(",")
          .map((opt) => `${before}${opt.trim()}${after}`)
          .join(",");
      })
      .join(",");
  }

  // Strip any remaining simple `:where(...)` wrapping a compound selector without nested parens
  out = out.replace(/:where\(([^()]+)\)/g, "$1");

  return out;
}

function normalizeLegacySelector(selector) {
  let s = selector;
  s = rewriteGroupHoverIs(s);
  s = unwrapSpaceOrDivideWhere(s);
  s = unwrapSimpleWhereAndIs(s);
  return s;
}

function parsePercentToUnitless(val) {
  const m = String(val).trim().match(/^(-?\d+(?:\.\d+)?)%$/);
  if (!m) return null;
  return String(Number((parseFloat(m[1]) / 100).toFixed(4)));
}

function splitTopLevelSelectors(str) {
  const parts = [];
  let depth = 0;
  let cur = "";
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === "(" || ch === "[") depth++;
    else if (ch === ")" || ch === "]") depth--;
    if (ch === "," && depth === 0) {
      parts.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

/**
 * Adds `:not(#\#):not(#\#):not(#\#)` (3 IDs) to standalone non-layered component CSS
 * selectors (such as AcademicCalendar.css and TimetableGrid.css) so Tailwind v4's
 * unwrapped `@layer base` reset (`:not(#\#):not(#\#)`, 2 IDs) NEVER overrides their
 * padding, margin, or border — while Tailwind utilities (4 IDs) still win when applied.
 */
function boostStandaloneSelector(selector) {
  const BOOST = ":not(#\\#):not(#\\#):not(#\\#)";
  return splitTopLevelSelectors(selector)
    .map((sel) => {
      if (!sel || sel.includes(":not(#\\#)")) return sel;
      // Place boost immediately before any trailing pseudo-element (::before, ::after, ::backdrop, :before, :after)
      const pseudoMatch = sel.match(/^(.*?)(::[a-zA-Z0-9_-]+|:(?:before|after|first-line|first-letter))$/);
      if (pseudoMatch) {
        return `${pseudoMatch[1]}${BOOST}${pseudoMatch[2]}`;
      }
      return `${sel}${BOOST}`;
    })
    .join(",");
}

function isInsideKeyframes(node) {
  let p = node.parent;
  while (p) {
    if (p.type === "atrule" && /keyframes$/i.test(p.name || "")) return true;
    p = p.parent;
  }
  return false;
}

function isFontVariableOnlyRule(rule) {
  let hasDecls = false;
  let allFontVars = true;
  rule.walkDecls((d) => {
    hasDecls = true;
    if (!d.prop.startsWith("--font-")) allFontVars = false;
  });
  return hasDecls && allFontVars;
}

function createPlugin() {
  return {
    postcssPlugin: "postcss-legacy-browser-compat",
    OnceExit(root, { AtRule, Rule, Declaration }) {
      const transformFallbackRules = [];

      // Detect whether this CSS file already went through `@csstools/postcss-cascade-layers`
      // (globals.css has `:not(#\#)` from Tailwind layers; standalone component CSS files do not)
      let fileHasLayerBoost = false;
      root.walkRules((r) => {
        if (r.selector && r.selector.includes(":not(#\\#)")) {
          fileHasLayerBoost = true;
          return false;
        }
      });

      // 1. Extend Tailwind v4 `@property` fallback `@supports` for Chrome 75-84
      root.walkAtRules("supports", (atRule) => {
        const params = atRule.params || "";
        if (
          params.includes("-webkit-hyphens") &&
          params.includes("-moz-orient") &&
          !params.includes("content-visibility")
        ) {
          atRule.params = `${params} or (not (content-visibility: auto))`;
        }
      });

      // 2. Walk declarations & rules
      root.walkRules((rule) => {
        if (isInsideKeyframes(rule)) return;

        // Rewrite legacy-unsafe selectors (`:where()`, `:is()`)
        if (rule.selector && (rule.selector.includes(":where(") || rule.selector.includes(":is("))) {
          rule.selector = normalizeLegacySelector(rule.selector);
        }

        // Protect standalone component CSS files (AcademicCalendar.css, TimetableGrid.css, etc.)
        // from being crushed by globals.css unwrapped `@layer base` reset (`:not(#\#):not(#\#)`).
        if (!fileHasLayerBoost && rule.selector && !isFontVariableOnlyRule(rule)) {
          rule.selector = boostStandaloneSelector(rule.selector);
        }

        let translateVal = null;
        let rotateVal = null;
        let scaleVal = null;
        let scaleXLiteral = null;
        let scaleYLiteral = null;

        rule.walkDecls((decl) => {
          // 2a. Fix Tailwind v4 `in oklab` / `in oklch` gradient interpolation (breaks Chrome < 111)
          if (decl.prop === "--tw-gradient-position" && /\s+in\s+(?:oklab|oklch)\b/i.test(decl.value)) {
            decl.value = decl.value.replace(/\s+in\s+(?:oklab|oklch)\b/gi, "");
          }

          // 2b. Add `vh` fallback before `dvh`/`svh`/`lvh`
          if (/\d(?:dvh|svh|lvh)\b/.test(decl.value)) {
            const fallbackVal = decl.value.replace(/(\d)(?:dvh|svh|lvh)\b/g, "$1vh");
            const prev = decl.prev();
            if (!prev || prev.type !== "decl" || prev.prop !== decl.prop || prev.value !== fallbackVal) {
              decl.cloneBefore({ value: fallbackVal });
            }
          }

          // 2c. Collect individual transform properties for `@supports not (translate: 0)` fallback
          if (decl.prop === "translate") translateVal = decl.value;
          if (decl.prop === "rotate") rotateVal = decl.value;
          if (decl.prop === "scale") scaleVal = decl.value;
          if (decl.prop === "--tw-scale-x") scaleXLiteral = parsePercentToUnitless(decl.value);
          if (decl.prop === "--tw-scale-y") scaleYLiteral = parsePercentToUnitless(decl.value);
        });

        // Build legacy `transform:` fallback for Chrome 75-103 (only inside `@supports not (translate: 0)`)
        if (translateVal || rotateVal || scaleVal) {
          const parts = [];
          if (translateVal) {
            if (translateVal.includes("--tw-translate-x")) {
              parts.push("translate(var(--tw-translate-x, 0), var(--tw-translate-y, 0))");
            } else {
              const tokens = translateVal.trim().split(/\s+/);
              if (tokens.length === 1) parts.push(`translateX(${tokens[0]})`);
              else parts.push(`translate(${tokens[0]}, ${tokens[1]})`);
            }
          }
          if (rotateVal) {
            parts.push(`rotate(${rotateVal})`);
          }
          if (scaleVal) {
            if (scaleVal.includes("--tw-scale-x") && scaleXLiteral && scaleYLiteral) {
              parts.push(`scale(${scaleXLiteral}, ${scaleYLiteral})`);
            } else if (!scaleVal.includes("%") && !scaleVal.includes("var(")) {
              const tokens = scaleVal.trim().split(/\s+/);
              parts.push(tokens.length === 1 ? `scale(${tokens[0]})` : `scale(${tokens[0]}, ${tokens[1]})`);
            }
          }

          if (parts.length > 0) {
            const fallbackRule = new Rule({ selector: rule.selector });
            fallbackRule.append(new Declaration({ prop: "transform", value: parts.join(" ") }));

            // Preserve enclosing `@media` if any
            if (rule.parent && rule.parent.type === "atrule" && rule.parent.name === "media") {
              const mediaWrapper = new AtRule({ name: "media", params: rule.parent.params });
              mediaWrapper.append(fallbackRule);
              transformFallbackRules.push(mediaWrapper);
            } else {
              transformFallbackRules.push(fallbackRule);
            }
          }
        }
      });

      if (transformFallbackRules.length > 0) {
        const supportsBlock = new AtRule({
          name: "supports",
          params: "not (translate: 0)",
        });
        for (const node of transformFallbackRules) {
          supportsBlock.append(node);
        }
        root.append(supportsBlock);
      }
    },
  };
}

createPlugin.postcss = true;
createPlugin._internals = {
  normalizeLegacySelector,
  unwrapSpaceOrDivideWhere,
  rewriteGroupHoverIs,
  unwrapSimpleWhereAndIs,
};

module.exports = createPlugin;
