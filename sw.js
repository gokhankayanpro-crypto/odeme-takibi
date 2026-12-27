// Ödeme Takibi: works offline after the first visit, and updates itself when a new version is published.
const CACHE = 'odeme-takibi-v17';
const FILES = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './maskable-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  // cache: 'reload' so the stored copies are the newest ones, not the browser's older copies.
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    const update = keys.some(k => k !== CACHE && k.startsWith('odeme-takibi'));
    // Only our own old copies: the other apps at this address keep their files in the same place.
    await Promise.all(keys.filter(k => k !== CACHE && k.startsWith('odeme-takibi')).map(k => caches.delete(k)));
    await self.clients.claim();
    // A new version replaced an old one: reload open windows so they show it right away.
    if (update) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // Network first, always asking the server whether the file changed; the cache is only for offline use.
    const net = req.mode === 'navigate'
      ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then(r => r.redirected ? fetch(req) : r)
      : fetch(req, { cache: 'no-cache' });
    e.respondWith(
      net.then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; })
        .catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match('./index.html')))
    );
  } else if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res;
      }))
    );
  }
});
