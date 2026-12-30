import { useState } from 'react';
import { valid, type Recipe } from './process';

type Saved = { name: string; settings: Recipe };
const key = 'jk_flow_recipes';
const legacyName = 'Original recipe';

function read(): Saved[] {
  const entries = localStorage.getItem(key);
  if (entries !== null) {
    const parsed = JSON.parse(entries);
    if (!Array.isArray(parsed) || !parsed.every(row =>
      typeof row?.name === 'string' && row.settings && valid(row.settings)
    )) throw Error('Invalid recipes');
    return parsed;
  }
  const legacy = JSON.parse(localStorage.getItem('jk_flow') || 'null');
  return legacy && valid(legacy) ? [{ name: legacyName, settings: legacy }] : [];
}

export function Recipes({ recipe, apply }: { recipe: Recipe; apply: (r: Recipe) => void }) {
  const [saved, setSaved] = useState<Saved[] | null>(() => {
    try { return read(); } catch { return null; }
  });
  const [name, rename] = useState('');
  const [message, say] = useState('');
  const label = name.trim() || 'My recipe';
  const exists = saved?.some(row => row.name === label);

  function change(remove = false) {
    try {
      const current = read();
      if (JSON.stringify(current) !== JSON.stringify(saved)) {
        setSaved(current);
        say('Recipes changed in another tab. Check the list and try again.');
        return;
      }
      const next = current.filter(row => row.name !== label);
      if (!remove) next.unshift({ name: label, settings: recipe });
      localStorage.setItem(key, JSON.stringify(next));
      setSaved(next);
      say(remove ? 'Recipe deleted.' : 'Saved on this device. No images saved.');
    } catch {
      say('Could not save changes. Check browser storage.');
    }
  }

  return (
    <details className="flow-recipes">
      <summary>Saved recipes ({saved?.length ?? 0})</summary>
      {!saved ? <p>Recipes unavailable. Check browser storage.</p> : <>
        <label>
          Recipe name
          <input value={name} maxLength={48} placeholder="My recipe"
            onChange={e => { rename(e.target.value); say(''); }} />
        </label>
        <div className="flow-row">
          <button disabled={!valid(recipe)} onClick={() => change()}>
            {exists ? 'Update recipe' : 'Save recipe'}
          </button>
          {exists && <button onClick={() => {
            if (window.confirm('Delete “' + label + '” from this device?')) change(true);
          }}>Delete</button>}
        </div>
        {saved.length > 0 && <small>Choose a recipe to apply its settings</small>}
        {saved.map(row => (
          <button key={row.name} onClick={() => {
            rename(row.name);
            apply(row.settings);
            say('Applied ' + row.name);
          }}>
            {row.name} · {row.settings.width}px {row.settings.format.toUpperCase()}
          </button>
        ))}
        <small role="status">{message}</small>
      </>}
    </details>
  );
}
