const BASE_PATH = new URL(self.registration.scope).pathname;
const CACHE_NAME = `lobbylens-static-v10-${BASE_PATH}`;
const APPLE_PAGE = `${BASE_PATH}scan/apple-ocr/index.html`;
const FONT_CSS = `${BASE_PATH}fonts/fonts.css?v=9`;

async function precacheAppleRoute() {
  const cache = await caches.open(CACHE_NAME);
  const response = await fetch(`${BASE_PATH}asset-manifest.json`, { cache: 'no-store' });
  if (!response.ok) throw new Error('Asset manifest unavailable');
  const manifest = await response.json();
  const assets = new Set([APPLE_PAGE, FONT_CSS, `${BASE_PATH}fonts/google-sans-latin-wght-normal.woff2`, `${BASE_PATH}fonts/google-sans-latin-ext-wght-normal.woff2`]);
  const seen = new Set();
  function collect(key) {
    if (seen.has(key)) return;
    seen.add(key);
    const entry = manifest[key];
    if (!entry) return;
    if (entry.file) assets.add(BASE_PATH + entry.file);
    for (const file of entry.css || []) assets.add(BASE_PATH + file);
    for (const file of entry.assets || []) assets.add(BASE_PATH + file);
    for (const imported of entry.imports || []) collect(imported);
  }
  collect('scan/apple-ocr/index.html');
  await cache.addAll([...assets]);
}

self.addEventListener('install', event => {
  event.waitUntil(precacheAppleRoute().then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([
    caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('lobbylens-static-') && key !== CACHE_NAME).map(key => caches.delete(key)))),
    self.clients.claim()
  ]));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => (await caches.match(request)) || (url.pathname.startsWith(`${BASE_PATH}scan/apple-ocr`) && await caches.match(APPLE_PAGE)) || Response.error()));
    return;
  }
  if (url.pathname === `${BASE_PATH}fonts/fonts.css`) {
    event.respondWith(fetch(request, { cache: 'no-store' }).then(async response => {
      if (response.ok) {
        try {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        } catch { /* A full cache should not block the network response. */ }
      }
      return response;
    }).catch(async () => (await caches.match(request)) || Response.error()));
    return;
  }
  if (url.pathname.startsWith(`${BASE_PATH}assets/`) || url.pathname.startsWith(`${BASE_PATH}fonts/`)) {
    event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(async response => {
      if (response.ok) {
        try {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        } catch { /* A full cache should not block the network response. */ }
      }
      return response;
    })));
  }
});
