// Retirement update for browsers that already installed the former offline worker.
// New LobbyLens visits do not register a service worker.
self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await self.registration.unregister();
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith('lobbylens-static-')).map(name => caches.delete(name)));
  })());
});
