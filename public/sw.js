// EMPHSS Official PWA & Push Service Worker — Version v159 (Vercel-Safe after() Push Reliability for All 28 Notification Triggers + Mobile Hero Button Polish)
const SW_VERSION = "emphss-pwa-v159";
const STATIC_CACHE = "emphss-static-v159";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      if ("caches" in self) {
        const keys = await caches.keys();
        await Promise.all(
          keys.filter((k) => k !== STATIC_CACHE).map((k) => caches.delete(k))
        );
      }
      await self.clients.claim();
      const windowClients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const client of windowClients) {
        client.postMessage({ type: "EMPHSS_SW_UPDATED", version: SW_VERSION });
      }
    })()
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// Cache-First ONLY for immutable Next.js static chunks & school icons so the PWA boots & switches tabs instantly.
// All HTML pages and /api/* requests go straight to the live network (never stale data).
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Never cache unhashed Turbopack/Next dev chunks on localhost.
  if (url.hostname === "localhost" || url.hostname === "127.0.0.1") return;

  const isImmutableAsset =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/emphss-crest") ||
    url.pathname.endsWith(".woff2");

  if (!isImmutableAsset) return;

  event.respondWith(
    caches.open(STATIC_CACHE).then(async (cache) => {
      const cached = await cache.match(req);
      if (cached) return cached;
      const res = await fetch(req);
      if (res && res.ok) {
        cache.put(req, res.clone()).catch(() => {});
      }
      return res;
    })
  );
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "EMPHSS",
    body: "You have a new school notification.",
    url: "/",
    tag: "emphss-alert",
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = {
        title: parsed.title || payload.title,
        body: parsed.body || parsed.message || payload.body,
        url: parsed.url || parsed.linkUrl || "/",
        tag: parsed.tag || parsed.id || "emphss-alert",
      };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  const options = {
    body: payload.body,
    icon: "/emphss-crest-192-v3.png?v=5",
    badge: "/icon.svg",
    tag: payload.tag,
    renotify: true,
    requireInteraction: true,
    vibrate: [240, 100, 240, 100, 300],
    data: { url: payload.url },
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const rawUrl =
    (event.notification.data && event.notification.data.url) || "/";
  let safePath = "/";
  let fullUrl = self.location.origin + "/";
  try {
    const parsed = new URL(rawUrl, self.location.origin);
    if (parsed.origin === self.location.origin) {
      safePath = parsed.pathname + parsed.search + parsed.hash;
      fullUrl = parsed.href;
    }
  } catch {
    // fallback to home
  }

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then(async (windowClients) => {
        for (const client of windowClients) {
          if ("focus" in client) {
            try {
              await client.focus();
            } catch {
              // ignore focus error
            }
            try {
              client.postMessage({ type: "EMPHSS_OPEN_URL", url: safePath });
            } catch {
              // ignore postMessage error
            }
            if ("navigate" in client) {
              try {
                await client.navigate(fullUrl);
              } catch {
                // fallback already posted
              }
            }
            return;
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(fullUrl);
        }
      })
  );
});
