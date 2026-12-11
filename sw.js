/* Spoor Voie — service worker (mode hors ligne)
   - Pages : réseau d'abord (les mises à jour de index.html passent tout de suite), sinon la copie en mémoire.
   - Bibliothèques et polices : copie en mémoire d'abord, mise à jour en arrière-plan.
   - Données en temps réel (iRail, Transitous, stats…) : jamais mises en mémoire. */
const CACHE = 'spoorvoie-v1';
const LIVE = ['api.irail.be', 'api.transitous.org', 'api.mapbox.com', 'events.mapbox.com', 'tiles.mapbox.com'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', 'index.html']).catch(() => {})).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (LIVE.includes(url.hostname) || url.pathname.endsWith('.php') || url.search.includes('key=')) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('index.html', copy)); return res; })
        .catch(() => caches.match('index.html').then((r) => r || caches.match('./')))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req).then((res) => { if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; }).catch(() => hit);
      return hit || net;
    })
  );
});
