/* Zenith · © 2026 Silverlight DevTech. All rights reserved. */
/* Offline support for both designs (Classic in this folder, New in new/), one worker for the whole app.
   Network first, so updates show up straight away; the cached copy is only used when there is no
   connection. Both designs' pages, styles and scripts are stored when the worker installs, so switching
   design works offline too; everything else is cached the first time it is fetched. */
const CACHE = 'zenith-offline-2';

const JS = ['anim', 'app', 'catalog', 'charts', 'data', 'engine', 'form-ui', 'form', 'fx', 'player'];
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/styles.css', 'js/design.js', 'js/version.js',
  ...JS.map(f => `js/${f}.js`),
  'icons/zenith.svg', 'icons/zenith-192.png', 'icons/apple-touch-icon.png',
  'new/', 'new/index.html', 'new/css/styles.css', 'new/js/icons.js',
  ...JS.map(f => `new/js/${f}.js`),
  'new/fonts/sen-latin-400-normal.woff2', 'new/fonts/sen-latin-700-normal.woff2', 'new/fonts/sen-latin-800-normal.woff2',
];

self.addEventListener('install', ev => {
  ev.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

// Drop the caches of earlier versions.
self.addEventListener('activate', ev => ev.waitUntil(
  caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('zenith-offline') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
));

self.addEventListener('fetch', ev => {
  const req = ev.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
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
        caches.match(req)
          // Pages ask for files with ?v=… to skip stale copies; offline, any stored copy of the file will do.
          .then(hit => hit || caches.match(req, { ignoreSearch: true }))
          .then(hit => hit || (req.mode === 'navigate'
            ? caches.match(new URL(url.pathname.includes('/new/') ? 'new/' : './', self.registration.scope).href)
            : undefined))
          .then(hit => hit || Response.error())
      )
  );
});
