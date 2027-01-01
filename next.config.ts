import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

const cspHeader = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-src 'self' https://maps.google.com https://www.google.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const nextConfig: NextConfig = {
  // Redirect ALL legacy *.vercel.app hosts (emphss.vercel.app, emphss-portal.vercel.app,
  // preview aliases) and accidental /index requests permanently to https://emphss.in/
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "(?<subdomain>.+)\\.vercel\\.app" }],
        destination: "https://emphss.in/:path*",
        permanent: true,
      },
      {
        source: "/index",
        destination: "/",
        permanent: true,
      },
      {
        source: "/index.html",
        destination: "/",
        permanent: true,
      },
    ];
  },
  // Photos migrated to Cloudflare R2 earlier may be stored in the DB as
  // plain object keys ("students/<file>.jpg"). Route those to the media
  // proxy so old and new photo references both display. New uploads
  // store "/api/media/<key>" directly.
  async rewrites() {
    const folders = [
      "students",
      "teachers",
      "notices",
      "homework",
      "corrections",
      "certificates",
    ];
    return folders.map((folder) => ({
      source: `/${folder}/:file([A-Za-z0-9_-]+\\.(?:jpg|jpeg|png|webp|gif))`,
      destination: `/api/media/${folder}/:file`,
    }));
  },
  async headers() {
    return [
      {
        source: "/:area(admin|teacher|student|login|fees|results|hall-of-fame|quiz-leaderboard|verify|admin-demo|salary-demo|concession-demo|preview-flows)/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
      {
        // Public branding lives at the root. Nested media and legacy rewrites must stay private.
        source: "/:file([A-Za-z0-9_-]+)\\.(png|jpg|jpeg|webp|svg|ico)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=604800, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/videos/:path*\\.mp4",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=2592000, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/(.*)",
        headers: [
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-DNS-Prefetch-Control", value: "off" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            value: cspHeader,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
