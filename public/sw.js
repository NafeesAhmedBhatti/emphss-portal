self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// Required fetch handler so Chrome / Android recognizes the site as a 100% installable PWA
self.addEventListener("fetch", () => {
  // Network-first default behavior handled natively by browser
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "EMPHSS • Official Alert",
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
    icon: "/emphss-logo-192.png",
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
  const targetUrl = (event.notification.data && event.notification.data.url) || "/";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if ("focus" in client) {
            client.navigate(targetUrl);
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});
