// Ödeme Takibi: works offline after the first visit, and updates itself when a new version is published.
const CACHE = 'odeme-takibi-v19';
const FILES = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './maskable-512.png', './apple-touch-icon.png'];
const SLOW = 4000; // ms to wait for the network before the stored copy opens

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
    if (!update) return;
    // A new version replaced an old one. The open page answers and reloads itself when nothing is being typed;
    // versions before 18 do not answer, so they are reloaded from here.
    for (const c of await self.clients.matchAll({ type: 'window' })) {
      const answered = await new Promise(r => {
        const ch = new MessageChannel();
        ch.port1.onmessage = () => r(true);
        c.postMessage({ surum: CACHE }, [ch.port2]);
        setTimeout(() => r(false), 1500);
      });
      if (!answered) c.navigate(c.url).catch(() => {});
    }
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // Network first, always asking the server whether the file changed. The stored copy is used when there is no
    // connection, when the server answers with an error, and when a weak connection takes longer than SLOW.
    const page = req.mode === 'navigate';
    const net = (page
      ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then(r => r.redirected ? fetch(req) : r)
      : fetch(req, { cache: 'no-cache' })
    ).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; });
    const stored = () => caches.match(req, { ignoreSearch: true }).then(hit => hit || (page ? caches.match('./index.html') : undefined));
    e.waitUntil(net.catch(() => {}));
    e.respondWith(new Promise((done, fail) => {
      const t = setTimeout(() => stored().then(hit => { if (hit) done(hit); }), SLOW);
      net.then(async res => { clearTimeout(t); done(res.status >= 400 && await stored() || res); },
        err => { clearTimeout(t); stored().then(hit => hit ? done(hit) : fail(err)); });
    }));
  } else if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res;
      }))
    );
  }
});
