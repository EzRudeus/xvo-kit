import {notify} from '../state/notify';
import { useEffect, useState } from 'react';
import { openLocalDb } from '../state/preferences';
import { clearRecents } from '../state/favorites-recents';
type Entry = { name: string; size: number; file?: File };
type Mode = 'off' | 'names' | 'copies';
const event = 'xvo-recent-files';
function mode(): Mode {
  try {
    const value = localStorage.getItem('jk_file_mode');
    return value === 'copies' || value === 'names' ? value : 'off';
  } catch {
    return 'off';
  }
}
async function entries(update?: (rows: Entry[]) => Entry[]) {
  const db = await openLocalDb();
  if (!db) throw Error('Storage unavailable');
  try {
    return await new Promise<Entry[]>((resolve, reject) => {
      const tx = db.transaction('recentFiles', update ? 'readwrite' : 'readonly');
      const store = tx.objectStore('recentFiles');
      const request = store.get('workspace');
      let rows: Entry[] = [];
      request.onsuccess = () => {
        rows = request.result?.rows ?? [];
        if (update) {
          rows = update(rows);
          if (rows.length) store.put({ id: 'workspace', rows });
          else store.delete('workspace');
        }
      };
      tx.oncomplete = () => {
        resolve(rows);
        if (update) window.dispatchEvent(new Event(event));
      };
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export function remember(file: File) {
  if (mode() === 'off') return;
  void entries((rows) => {
    const policy = mode();
    if (policy === 'off') return [];
    const { name, size } = file;
    return [
      { name, size, file: policy === 'copies' && size <= 25 * 1024 * 1024 ? file : undefined },
      ...rows.filter((row) => row.name !== name || row.size !== size),
    ].slice(0, 5);
  }).catch(() => {});
}
export function RecentFiles({ open }: { open: (file: File) => void }) {
  const [rows, set] = useState<Entry[]>([]);
  useEffect(() => {
    let active = true;
    function load() {
      if (mode() === 'off') {
        set([]);
        return;
      }
      entries()
        .then((items) => {
          if (active) set(items);
        })
        .catch(() => {});
    }
    load();
    window.addEventListener(event, load);
    return () => {
      active = false;
      window.removeEventListener(event, load);
    };
  }, []);
  if (!rows.length) return null;
  return (
    <section className="kit-block">
      <h3>Recent files</h3>
      <div className="kit-chips">
        {rows.map(({ name, size, file }) => (
          <button key={name + ':' + size} disabled={!file} onClick={() => file && open(file)}>
            {name} · {Math.ceil(size / 1024)} KB {file ? '↗' : '· name only'}
          </button>
        ))}
      </div>
    </section>
  );
}
export function HistorySettings() {
  const [value, set] = useState(mode),
    [status, say] = useState('');
  async function change(next: Mode, clear = false) {
    try {
      localStorage.setItem('jk_file_mode', next);
      set(next);
      await entries((rows) =>
        clear || next === 'off'
          ? []
          : next === 'names'
            ? rows.map(({ name, size }) => ({ name, size }))
            : rows,
      );
      const text=clear?'File history cleared.':next==='off'?'File history disabled and cleared.':next==='copies'?'Local file copies enabled.':value==='copies'?'File copies disabled. Names and sizes retained.':'File history enabled.';
      say(text);notify(text);
    } catch {
      notify('Could not update file history.',true);say('Could not update local storage. Check browser permissions.');
    }
  }
  return (
    <section className="jk-surface space-y-3">
      <h2 className="font-bold uppercase">Recent files</h2>
      <p>
        Remember up to five files opened through the universal file picker in this browser. Copies are
        optional and limited to 25 MB per file. Turning history off clears the list.
      </p>
      <label className="density-control">
        <input type="checkbox" role="switch" checked={value !== 'off'}
          onChange={e => change(e.target.checked ? 'names' : 'off')} />
        Remember names and sizes
      </label>
      <label className="density-control">
        <input type="checkbox" role="switch" checked={value === 'copies'} disabled={value === 'off'}
          onChange={e => change(e.target.checked ? 'copies' : 'names')} />
        Keep copies on this device
      </label>
      <div className="flow-row">
        <button className="kit-return" onClick={() => change(value, true)}>
          Clear recent files
        </button>
        <button
          className="kit-return"
          onClick={() => {
            clearRecents();
            say('Tool history cleared.');
          }}
        >
          Clear tool history
        </button>
      </div>
      <small role="status">{status}</small>
    </section>
  );
}
