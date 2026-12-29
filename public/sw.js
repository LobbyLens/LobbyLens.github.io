const BASE_PATH = new URL(self.registration.scope).pathname;
const CACHE_NAME = `lobbylens-static-__BUILD_ID__-${BASE_PATH}`;
const HOME_PAGE = BASE_PATH;
const APPLE_PAGE = `${BASE_PATH}scan/apple-ocr/index.html`;
const FONT_CSS = `${BASE_PATH}fonts/fonts.css?v=13`;

async function precacheApp() {
  const cache = await caches.open(CACHE_NAME);
  const response = await fetch(`${BASE_PATH}asset-manifest.json`, { cache: 'no-store' });
  if (!response.ok) throw new Error('Asset manifest unavailable');
  const manifest = await response.json();
  const assets = new Set([
    HOME_PAGE, APPLE_PAGE, FONT_CSS, `${BASE_PATH}manifest.webmanifest`,
    `${BASE_PATH}icons/icon-192.png`, `${BASE_PATH}icons/icon-512.png`, `${BASE_PATH}icons/apple-touch-icon.png`,
    `${BASE_PATH}fonts/radio-canada-aboriginal-wght-normal.woff2`,
    `${BASE_PATH}fonts/radio-canada-vietnamese-wght-normal.woff2`,
    `${BASE_PATH}fonts/radio-canada-latin-ext-wght-normal.woff2`,
    `${BASE_PATH}fonts/radio-canada-latin-wght-normal.woff2`
  ]);
  const seen = new Set();
  function collect(key) {
    if (seen.has(key)) return;
    seen.add(key);
    const entry = manifest[key];
    if (!entry) throw new Error(`Missing build asset: ${key}`);
    if (entry.file) assets.add(BASE_PATH + entry.file);
    for (const file of entry.css || []) assets.add(BASE_PATH + file);
    for (const file of entry.assets || []) assets.add(BASE_PATH + file);
    for (const imported of [...(entry.imports || []), ...(entry.dynamicImports || [])]) collect(imported);
  }
  collect('index.html');
  collect('scan/apple-ocr/index.html');
  await cache.addAll([...assets]);
}

self.addEventListener('install', event => {
  event.waitUntil(precacheApp().then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([
    caches.keys().then(keys => {
      const older = keys.filter(key => key.startsWith('lobbylens-static-') && key !== CACHE_NAME);
      return Promise.all(older.slice(0, -1).map(key => caches.delete(key)));
    }),
    self.clients.claim()
  ]));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(BASE_PATH)) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const key = url.pathname.startsWith(`${BASE_PATH}scan/apple-ocr`) ? APPLE_PAGE : HOME_PAGE;
      try {
        const response = await fetch(request, { cache: 'no-store' });
        if (response.ok) await cache.put(key, response.clone());
        return response;
      } catch { return (await cache.match(key)) || Response.error(); }
    })());
    return;
  }

  if (url.pathname === `${BASE_PATH}fonts/fonts.css` || url.pathname === `${BASE_PATH}manifest.webmanifest`) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request, { cache: 'no-store' });
        if (response.ok) await cache.put(request, response.clone());
        return response;
      } catch { return (await cache.match(request)) || Response.error(); }
    })());
    return;
  }

  if (url.pathname.startsWith(`${BASE_PATH}assets/`) || url.pathname.startsWith(`${BASE_PATH}fonts/`) || url.pathname.startsWith(`${BASE_PATH}icons/`)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await caches.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) {
        try { await cache.put(request, response.clone()); } catch { /* A full cache should not block the response. */ }
      }
      return response;
    })());
  }
});
