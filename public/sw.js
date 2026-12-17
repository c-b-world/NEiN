/* NEiN防災 service worker.
 *
 * Purpose: the app shell must open offline (disaster conditions are exactly
 * when connectivity drops), so navigations fall back to the cached shell
 * and same-origin static assets are served stale-while-revalidate.
 *
 * Safety rule: live disaster data is NEVER cached here. Cross-origin
 * requests (JMA, P2P地震情報, Open-Meteo, map tiles, ...) bypass this
 * worker entirely, so nothing stale can be presented as current data.
 * The in-app offline banner is responsible for warning that displayed
 * information may not be up to date.
 */
const CACHE_NAME = 'nein-shell-v1';
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Never intercept cross-origin traffic: live APIs and tiles must either
  // come from the network or fail visibly, never from a cache.
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          return response;
        })
        .catch(() =>
          caches
            .match('./index.html', { ignoreSearch: true })
            .then((cached) => cached || caches.match('./', { ignoreSearch: true })),
        ),
    );
    return;
  }

  const isStaticAsset = ['script', 'style', 'image', 'font', 'manifest'].includes(
    request.destination,
  );
  if (!isStaticAsset) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    }),
  );
});
