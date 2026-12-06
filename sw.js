const CACHE_NAME = 'discorsi-v4';

// File dell'app: sempre aggiornati dalla rete, la cache serve solo offline
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icona-192.png',
  './icona-512.png'
];

// Librerie esterne con versione fissa: possono restare in cache
const CDN_ASSETS = [
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.25/jspdf.plugin.autotable.min.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(ASSETS).then(() =>
        Promise.all(CDN_ASSETS.map((u) => cache.add(u).catch(() => {})))
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = req.url;

  // Solo richieste GET http/https; il resto (Firebase, POST, ecc.) va direttamente in rete
  if (req.method !== 'GET' || !url.startsWith('http')) return;

  const stessaOrigine = url.startsWith(self.location.origin);
  const libreriaFissa = url.includes('cdnjs.cloudflare.com') || url.includes('gstatic.com/firebasejs');

  if (libreriaFissa) {
    // Librerie con versione nell'URL: cache prima, rete se manca
    e.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.status === 200) {
            const copia = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copia));
          }
          return res;
        });
      })
    );
    return;
  }

  if (stessaOrigine) {
    // File dell'app: rete prima (sempre l'ultima versione), cache solo se offline
    e.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((res) => {
          if (res && res.status === 200) {
            const copia = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copia));
          }
          return res;
        })
        .catch(() => caches.match(req).then((c) => c || caches.match('./index.html')))
    );
  }
});
