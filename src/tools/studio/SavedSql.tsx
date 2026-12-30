import { useState } from 'react';

const key = 'jk_saved_queries_v1';
type Script = { name: string; sql: string };

export function readScripts(): Script[] {
  const scripts = JSON.parse(localStorage.getItem(key) ?? '[]');
  if (
    !Array.isArray(scripts) ||
    !scripts.every((row) => typeof row?.name === 'string' && typeof row?.sql === 'string')
  )
    throw Error('Invalid library');
  return scripts;
}

export function SavedSql({ value, open }: { value: string; open: (sql: string) => void }) {
  const [name, rename] = useState('');
  const [items, update] = useState<Script[]>([]);
  const [message, say] = useState('');
  function sync(action?: 'save' | 'remove', item?: Script) {
    try {
      const current = readScripts();
      let next = current;
      if (action === 'save') {
        const title = name.trim();
        if (!title || !value.trim()) return;
        if (current.some((r) => r.name === title)) {
          update(current);
          say('That name is already in use. Choose another name.');
          return;
        }
        next = [{ name: title, sql: value }, ...current];
      } else if (action === 'remove') {
        if (!confirm('Delete this saved query from the browser?')) return;
        next = current.filter((r) => r.name !== item?.name || r.sql !== item?.sql);
      }
      if (action) {
        if (next.length) localStorage.setItem(key, JSON.stringify(next));
        else localStorage.removeItem(key);
        if (action === 'save') rename('');
      }
      say(action === 'save' ? 'Saved in this browser.' : '');
      update(next);
    } catch {
      say('Could not access saved scripts. Download your SQL instead.');
    }
  }
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open) sync();
      }}
    >
      <summary>Saved queries</summary>
      <small>
        Saving stores the entire script, including any imported data, in this browser. Opening a script
        does not execute it.
      </small>
      <label>
        Query name
        <input maxLength={64} value={name} onChange={(e) => rename(e.target.value)} />
      </label>
      <button disabled={!name.trim() || !value.trim()} onClick={() => sync('save')}>
        Save query
      </button>
      <p role="status" aria-label="Saved scripts">{message}</p>
      {items.map((item) => (
        <div className="studio-actions" key={item.name}>
          <button style={{ overflowWrap: 'anywhere' }} onClick={() => open(item.sql)}>
            Open {item.name}
          </button>
          <button aria-label={'Delete ' + item.name} onClick={() => sync('remove', item)}>
            Delete
          </button>
        </div>
      ))}
    </details>
  );
}
