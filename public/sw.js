/**
 * Minimal service worker for the trade journal.
 *
 * Caches static assets (css, js, images, fonts) on first use and serves them
 * offline. API calls always go to the network. The app shell (HTML) is
 * network-first so updates show up immediately.
 *
 * No hardcoded build hashes — assets are cached generically at runtime.
 */
const CACHE = "trade-journal-v1";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // Never intercept cross-origin or API calls.
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api")) {
    return;
  }

  // Cache-first for static assets (css, js, images, fonts).
  if (/\.(css|js|png|svg|woff2|ico|webp|json)$/.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        const clone = res.clone();
        caches.open(CACHE).then((c) => c.put(req, clone));
        return res;
      }))
    );
    return;
  }

  // Network-first for HTML (app shell).
  event.respondWith(
    fetch(req)
      .then((res) => {
        const clone = res.clone();
        caches.open(CACHE).then((c) => c.put(req, clone));
        return res;
      })
      .catch(() => caches.match(req))
  );
});