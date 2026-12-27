// Keeps a copy of the site on the phone, used only when there is no internet: online, the newest files always win.
const CACHE = "menupizzeria";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const answer = await fetch(e.request);
      if (answer.ok) e.waitUntil(cache.put(e.request, answer.clone()));
      return answer;
    } catch (error) {
      const copy = await cache.match(e.request);
      if (copy) return copy;
      throw error;
    }
  })());
});
