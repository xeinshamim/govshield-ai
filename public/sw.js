/* GovShield AI — Security-Bounded Offline Shell Service Worker */
const SHELL_CACHE = 'govshield-public-shell-v4';

const PUBLIC_PRECACHE_ASSETS = [
  '/manifest.webmanifest',
  '/icon.svg',
  '/apple-touch-icon.png',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/theme-init.js',
];

const NEVER_CACHE_PREFIXES = [
  '/api/',
  '/metrics',
  '/console',
  '/command',
  '/assets/aistudio',
  '/.well-known/',
  '/node_modules/',
  '/@vite/',
  '/@id/',
  '/@fs/',
  '/@react-refresh',
];

function shouldBypass(request, url) {
  if (request.method !== 'GET') return true;
  if (url.origin !== self.location.origin) return true;
  if (request.headers && request.headers.has('authorization')) return true;
  return NEVER_CACHE_PREFIXES.some(
    (prefix) => url.pathname === prefix || url.pathname.startsWith(prefix),
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(PUBLIC_PRECACHE_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== SHELL_CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (shouldBypass(request, url)) {
    return;
  }

  // Network-first for public HTML navigation with cached shell fallback when offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => {
          const fallbackRoute = url.pathname === '/bn' || url.pathname.startsWith('/bn/') ? '/bn' : '/en';
          return caches.match(request).then((hit) => hit || caches.match(fallbackRoute) || caches.match('/en'));
        }),
    );
    return;
  }

  // Stale-while-revalidate for public static assets (JS, CSS, fonts, icons, images)
  const isStaticAsset =
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/src/assets/images/') ||
    PUBLIC_PRECACHE_ASSETS.includes(url.pathname);

  if (isStaticAsset) {
    event.respondWith(
      caches.open(SHELL_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          const networkPromise = fetch(request)
            .then((response) => {
              if (response && response.ok && response.type === 'basic') {
                cache.put(request, response.clone());
              }
              return response;
            })
            .catch(() => cached);
          return cached || networkPromise;
        }),
      ),
    );
  }
});
