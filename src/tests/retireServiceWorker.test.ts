import { afterEach, describe, expect, it, vi } from 'vitest';
import { retireServiceWorker } from '../utils/retireServiceWorker';

afterEach(() => vi.unstubAllGlobals());

describe('retiring the former PWA worker', () => {
  it('unregisters only the LobbyLens worker, clears its caches, and reloads its controlled page', async () => {
    const origin = 'https://lobbylens.github.io';
    const scope = new URL(import.meta.env.BASE_URL, origin).href;
    const scriptURL = new URL(`${import.meta.env.BASE_URL}sw.js`, origin).href;
    const unregister = vi.fn().mockResolvedValue(true);
    const unrelatedUnregister = vi.fn();
    const reload = vi.fn();
    const deleteCache = vi.fn().mockResolvedValue(true);
    vi.stubGlobal('window', { location: { origin, reload }, caches: {} });
    vi.stubGlobal('navigator', { serviceWorker: {
      controller: { scriptURL },
      getRegistrations: vi.fn().mockResolvedValue([
        { scope, active: { scriptURL }, unregister },
        { scope: `${origin}/other/`, active: { scriptURL: `${origin}/other/sw.js` }, unregister: unrelatedUnregister },
      ]),
    } });
    vi.stubGlobal('caches', { keys: vi.fn().mockResolvedValue(['lobbylens-static-old', 'unrelated-cache']), delete: deleteCache });

    await retireServiceWorker();

    expect(unregister).toHaveBeenCalledOnce();
    expect(unrelatedUnregister).not.toHaveBeenCalled();
    expect(deleteCache).toHaveBeenCalledExactlyOnceWith('lobbylens-static-old');
    expect(reload).toHaveBeenCalledOnce();
  });
});
