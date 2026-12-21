const CACHE_NAME = 'gpf-port-cache-v4';
const URLS_TO_CACHE = [
  './',
  './manifest.json',
  './icon-port.png',
  '../config.js',
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js',
  'https://fonts.googleapis.com/css2?family=Sarabun:wght@400;500;600;700&display=swap'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return Promise.allSettled(
        URLS_TO_CACHE.map(url =>
          fetch(new Request(url, { cache: 'reload' }))
            .then(r => { if (r.ok) return cache.put(url, r); })
            .catch(err => console.warn('[SW Port] Cache failed:', url, err))
        )
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(names =>
      Promise.all(names.map(c => (c.startsWith('gpf-port-') && c !== CACHE_NAME) ? caches.delete(c) : undefined))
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
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() => {
        return caches.match(event.request).then(cached => {
          if (cached) return cached;
          if (event.request.headers.get('accept')?.includes('text/html')) {
            return caches.match('./');
          }
          return new Response('Network error (offline)', { status: 408, headers: { 'Content-Type': 'text/plain' } });
        });
      })
  );
});
