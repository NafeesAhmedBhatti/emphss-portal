import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

test("layout.tsx does not set relative './' canonical or og:url (prevents Next.js /index canonical bug)", () => {
  const layout = fs.readFileSync(path.join(ROOT, "src/app/layout.tsx"), "utf8");
  assert.doesNotMatch(
    layout,
    /canonical:\s*["']\.\/["']/,
    'Root layout must not declare canonical: "./" because Next.js resolves root to /index'
  );
  assert.doesNotMatch(
    layout,
    /url:\s*["']\.\/["']/,
    'Root layout must not declare openGraph.url: "./" because Next.js resolves root to /index'
  );
});

test("next.config.ts permanently redirects /index and /index.html to /", () => {
  const cfg = fs.readFileSync(path.join(ROOT, "next.config.ts"), "utf8");
  assert.match(cfg, /source:\s*["']\/index["'][\s\S]*?destination:\s*["']\/["'][\s\S]*?permanent:\s*true/);
  assert.match(cfg, /source:\s*["']\/index\.html["'][\s\S]*?destination:\s*["']\/["'][\s\S]*?permanent:\s*true/);
});

test("sitemap.ts excludes all X-Robots-Tag noindex routes so Google Search Console never sees sitemap/noindex contradictions", () => {
  const sitemapSrc = fs.readFileSync(path.join(ROOT, "src/app/sitemap.ts"), "utf8");
  const noindexRoutes = [
    "/results",
    "/hall-of-fame",
    "/student",
    "/quiz-leaderboard",
    "/admin",
    "/teacher",
    "/fees",
    "/login",
    "/verify",
  ];
  for (const r of noindexRoutes) {
    assert.doesNotMatch(
      sitemapSrc,
      new RegExp(`path:\\s*["']${r.replace("/", "\\/")}["']`),
      `sitemap.ts must not list noindex route ${r}`
    );
  }
});

test("compiled Next.js static HTML has exact self-referencing canonicals (zero /index canonicals, zero double titles)", () => {
  const appOut = path.join(ROOT, ".next/server/app");
  if (!fs.existsSync(appOut)) return;

  const expectedPages = [
    { file: "index.html", canonical: "https://emphss.in/", isHome: true },
    { file: "about.html", canonical: "https://emphss.in/about" },
    { file: "admissions.html", canonical: "https://emphss.in/admissions" },
    { file: "school-life.html", canonical: "https://emphss.in/school-life" },
    { file: "principal.html", canonical: "https://emphss.in/principal" },
    { file: "record-office.html", canonical: "https://emphss.in/record-office" },
    { file: "contact.html", canonical: "https://emphss.in/contact" },
    { file: "register.html", canonical: "https://emphss.in/register" },
    { file: "privacy-policy.html", canonical: "https://emphss.in/privacy-policy" },
  ];

  const homeTitle = "EMPHSS School | English Medium Public Higher Secondary School, Bawli";

  for (const { file, canonical, isHome } of expectedPages) {
    const full = path.join(appOut, file);
    if (!fs.existsSync(full)) continue;
    const html = fs.readFileSync(full, "utf8");

    assert.doesNotMatch(
      html,
      /https:\/\/emphss\.in\/index\b/,
      `${file} must never emit https://emphss.in/index canonical or og:url`
    );

    const canonMatch = html.match(/<link[^>]+rel="canonical"[^>]+href="([^"]+)"/i);
    assert.ok(canonMatch, `${file} must emit a canonical link tag`);
    assert.equal(
      canonMatch[1].replace(/\/$/, ""),
      canonical.replace(/\/$/, ""),
      `${file} canonical mismatch`
    );

    const ogUrlMatch = html.match(/<meta[^>]+property="og:url"[^>]+content="([^"]+)"/i);
    assert.ok(ogUrlMatch, `${file} must emit og:url`);
    assert.equal(
      ogUrlMatch[1].replace(/\/$/, ""),
      canonical.replace(/\/$/, ""),
      `${file} og:url mismatch`
    );

    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    assert.ok(titleMatch, `${file} must emit <title>`);
    assert.doesNotMatch(
      titleMatch[1],
      /\| EMPHSS Bawli \| EMPHSS Bawli/,
      `${file} must not have duplicate EMPHSS Bawli suffix`
    );
    if (!isHome) {
      assert.notEqual(
        titleMatch[1],
        homeTitle,
        `${file} must have its own unique title rather than reusing the homepage title`
      );
    }
  }
});
