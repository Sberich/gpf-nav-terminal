const CACHE_NAME = 'gpf-robo-cache-v7';
const URLS_TO_CACHE = [
  './',
  './manifest.json',
  './favicon.png',
  './favicon.svg',
  '../config.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return Promise.allSettled(
        URLS_TO_CACHE.map(url =>
          fetch(new Request(url, { cache: 'reload' }))
            .then(r => { if (r.ok) return cache.put(url, r); })
            .catch(err => console.warn('[SW Robo] Cache failed:', url, err))
        )
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(names =>
      Promise.all(names.map(c => (c.startsWith('gpf-robo-') && c !== CACHE_NAME) ? caches.delete(c) : undefined))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  // Ignore non-GET requests
  if (event.request.method !== 'GET') return;
  
  const url = new URL(event.request.url);
  // Ignore API calls and Google Script URLs
  if (url.hostname === 'script.google.com' || url.hostname === 'script.googleusercontent.com') {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then(response => {
        if (response && (response.status === 200 || response.type === 'opaque')) {
          const isNavChart = url.pathname.endsWith('/nav_chart.json');
          const hasTimestampParam = url.searchParams.has('t');
          if (!hasTimestampParam || isNavChart) {
            const clone = response.clone();
            const cacheKey = isNavChart ? url.origin + url.pathname : event.request;
            caches.open(CACHE_NAME).then(cache => cache.put(cacheKey, clone));
          }
        }
        return response;
      })
      .catch(() => {
        const isNavChart = url.pathname.endsWith('/nav_chart.json');
        const lookupKey = isNavChart ? url.origin + url.pathname : event.request;
        return caches.match(lookupKey).then(cached => {
          if (cached) return cached;
          if (event.request.headers.get('accept')?.includes('text/html')) {
            return caches.match('./');
          }
          return new Response('Network error (offline)', { status: 408, headers: { 'Content-Type': 'text/plain' } });
        });
      })
  );
});
