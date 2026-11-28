/* Zenith · © 2026 Silverlight DevTech. All rights reserved. */
/* Offline support. Network first, so updates show up straight away; the cached copy is only used
   when there is no connection. Everything the app loads is cached the first time it is fetched. */
const CACHE = 'zenith-offline';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', ev => ev.waitUntil(self.clients.claim()));

self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  ev.respondWith(
    fetch(req)
      .then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then(hit => hit || (req.mode === 'navigate' ? caches.match('./') : undefined))
          .then(hit => hit || Response.error())
      )
  );
});
