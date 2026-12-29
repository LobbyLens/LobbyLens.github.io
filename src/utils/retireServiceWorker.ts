// Remove the former offline worker without touching parcel data in IndexedDB.
export async function retireServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const oldScriptUrl = new URL(`${import.meta.env.BASE_URL}sw.js`, window.location.origin).href;
  const appScope = new URL(import.meta.env.BASE_URL, window.location.origin).href;
  const controlledByOldWorker = navigator.serviceWorker.controller?.scriptURL === oldScriptUrl;
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    const oldRegistrations = registrations.filter(registration =>
      registration.scope === appScope &&
      [registration.active, registration.waiting, registration.installing].some(worker => worker?.scriptURL === oldScriptUrl)
    );
    const removed = await Promise.all(oldRegistrations.map(registration => registration.unregister()));
    if ('caches' in window) {
      const names = await caches.keys();
      await Promise.all(names.filter(name => name.startsWith('lobbylens-static-')).map(name => caches.delete(name)));
    }
    // A controller remains on the current page until navigation. Reload once to use the network.
    if (controlledByOldWorker && removed.some(Boolean)) window.location.reload();
  } catch { /* The website still works if browser cleanup is unavailable. */ }
}
