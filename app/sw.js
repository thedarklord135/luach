/* Service Worker — לוח זמנים
 * Strategy:
 *  - luach.html (the board): network-first → always fresh when online,
 *    cached fallback when offline. This is the update channel: git push → next
 *    reload (or the built-in 03:00 nightly reload) picks the new version.
 *  - Everything else (hebcal bundle, background images, fonts): cache-first —
 *    heavy and rarely changes; downloaded once, then served locally forever.
 * Bump VERSION to force-refresh all cached assets.
 */
const VERSION = 'luach-v1';
const CORE = ['./', 'luach.html', 'lib/hebcal-bundle.min.js', 'manifest.webmanifest', 'icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;   // external APIs (ipapi, sportsdb) — never cached

  const isBoard = url.pathname.endsWith('/luach.html') || url.pathname.endsWith('/');
  if (isBoard) {
    // network-first: fresh board when online, cached board offline
    e.respondWith(
      fetch(e.request)
        .then(r => { const cp = r.clone(); caches.open(VERSION).then(c => c.put(e.request, cp)); return r; })
        .catch(() => caches.match(e.request))
    );
    return;
  }
  // cache-first for static assets (images, lib)
  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
      if (r.ok && e.request.method === 'GET') {
        const cp = r.clone(); caches.open(VERSION).then(c => c.put(e.request, cp));
      }
      return r;
    }))
  );
});
