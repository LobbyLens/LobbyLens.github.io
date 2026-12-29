export function registerServiceWorker() {
  if (!import.meta.env.PROD || !window.isSecureContext || !('serviceWorker' in navigator)) return;
  const register = async () => {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let updateReady = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController && !updateReady) {
        updateReady = true;
        window.dispatchEvent(new Event('lobbylens:update-ready'));
      }
    });
    try {
      const registration = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL, updateViaCache: 'none' });
      const checkForUpdate = () => { if (navigator.onLine) void registration.update().catch(() => {}); };
      checkForUpdate();
      window.addEventListener('pageshow', checkForUpdate);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkForUpdate(); });
      window.setInterval(checkForUpdate, 15 * 60 * 1000);
    } catch { /* The app remains usable without offline support. */ }
  };
  if (document.readyState === 'complete') void register();
  else window.addEventListener('load', () => { void register(); }, { once: true });
}
