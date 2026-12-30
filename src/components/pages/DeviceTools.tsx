import { useState } from 'react';
import { getFavorites, replaceFavorites } from '../../state/favorites-recents';
import { getToolBySlug } from '../../tools/registry';
import { setTheme, usePreferences } from '../../state/preferences';

export function DeviceTools({ refresh }: { refresh: () => void }) {
  const [status, say] = useState('');
  const { theme } = usePreferences();
  function backup() {
    const data = {
      format: 'xvokit-settings-v1',
      theme,
      density: document.documentElement.dataset.density || 'normal',
      favorites: getFavorites(),
    };
    const a = document.createElement('a');
    a.download = 'xvokit-settings.json';
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  async function restore(file: File) {
    try {
      if (file.size > 65536) throw Error();
      const data = JSON.parse(await file.text());
      if (
        data?.format !== 'xvokit-settings-v1' ||
        !['light', 'dark', 'system'].includes(data.theme) ||
        !['normal', 'compact'].includes(data.density) ||
        !Array.isArray(data.favorites) ||
        !data.favorites.every((slug: unknown) => typeof slug === 'string' && getToolBySlug(slug))
      )
        throw Error();
      if (!confirm('Replace your theme, card size and favorites with this backup?')) return;
      localStorage.setItem('jk_density', data.density);
      document.documentElement.dataset.density = data.density;
      replaceFavorites(data.favorites);
      setTheme(data.theme);
      refresh();
      say('Preferences applied.');
    } catch {
      say('Could not import. Check the XVOKIT backup and available storage.');
    }
  }
  async function clean() {
    try {
      const names = (await caches.keys()).filter((name) => name.startsWith('xvo-kit-'));
      const current = names.at(-1);
      if (!current) return say('No offline library found.');
      const cache = await caches.open(current);
      if (await cache.match('/__pending'))
        return say('Let the offline library finish or run repair before cleanup.');
      const pages = (await cache.keys()).filter((r) => new URL(r.url).pathname.endsWith('/'));
      if (
        !confirm(
          'Remove cached page copies and previous library versions? Your tools and saved projects will remain.',
        )
      )
        return;
      await Promise.all(names.slice(0, -1).map((key) => caches.delete(key)));
      await Promise.all(pages.map((r) => cache.delete(r)));
      say('Removed ' + pages.length + ' cached page copies. The current offline library was kept.');
    } catch {
      say('The browser could not clean the offline cache.');
    }
  }
  async function repair() {
    const controller = navigator.serviceWorker?.controller;
    if (!controller || !navigator.onLine)
      return say('Reconnect and reload the website to check the offline library.');
    const channel = new MessageChannel();
    const timer = setTimeout(() => {
      channel.port1.close();
      say('Repair is taking longer than expected. Check again later.');
    }, 120000);
    channel.port1.onmessage = (e) => {
      clearTimeout(timer);
      channel.port1.close();
      say(e.data);
    };
    say('Checking installed tools…');
    controller.postMessage('repair-library', [channel.port2]);
  }
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <button className="jk-button" onClick={repair}>
          Repair offline tools
        </button>
        <button className="jk-button" onClick={clean}>
          Clean cached pages
        </button>
        <button className="jk-button" onClick={backup}>
          Export preferences
        </button>
        <label className="jk-button cursor-pointer focus-within:outline">
          Import preferences
          <input
            className="sr-only"
            type="file"
            accept=".json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void restore(file);
            }}
          />
        </label>
      </div>
      <p className="text-sm">
        Preferences include your theme, card size and ordered favorites. Files, drafts and history stay
        on this device.
      </p>
      <p role="status">{status}</p>
    </>
  );
}
