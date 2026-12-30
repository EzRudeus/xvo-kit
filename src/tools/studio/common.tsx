import { useState, type ReactNode } from 'react';
import './studio.css';

export function download(data: BlobPart, name: string, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function useHistory<T>(initial: T, key?: string) {
  const [error, fail] = useState('');
  const [value, set] = useState<T>(() => {
    if (key)
      try {
        return JSON.parse(localStorage.getItem(key) ?? 'null') ?? initial;
      } catch {
        return initial;
      }
    return initial;
  });
  const [past, back] = useState<T[]>([]),
    [future, forward] = useState<T[]>([]);
  function apply(v: T) {
    set(v);
    if (key)
      try {
        localStorage.setItem(key, JSON.stringify(v));
        fail('');
      } catch {
        fail('Storage unavailable. Changes are in memory only.');
      }
  }
  function change(v: T) {
    back([...past.slice(-39), value]);
    forward([]);
    apply(v);
  }
  const actions = (
    <div className="studio-actions">
      <button
        disabled={!past.length}
        onClick={() => {
          forward([value, ...future]);
          apply(past[past.length - 1]);
          back(past.slice(0, -1));
        }}
      >
        Undo
      </button>
      <button
        disabled={!future.length}
        onClick={() => {
          back([...past, value]);
          apply(future[0]);
          forward(future.slice(1));
        }}
      >
        Redo
      </button>
      <button
        onClick={() => {
          if (confirm('Reset these values? You can undo this change.')) change(initial);
        }}
      >
        Reset
      </button>
      {error && <span role="alert">{error}</span>}
    </div>
  );
  return { value, change, actions };
}
export function Studio({
  children,
  preview,
  actions,
  heading = 'Live preview',
}: {
  children: ReactNode;
  preview: ReactNode;
  actions: ReactNode;
  heading?: string;
}) {
  const [width, resize] = useState(40);
  const [expanded, expand] = useState(false);
  return (
    <div className="studio" style={{ '--editor-width': width + '%' } as React.CSSProperties}>
      <section className="jk-surface">
        {actions}
        {children}
      </section>
      <section
        className={'jk-surface' + (expanded ? ' preview-full' : '')}
        onKeyDown={(e) => {
          if (e.key === 'Escape') expand(false);
        }}
      >
        <div className="studio-actions">
          <h2>{heading}</h2>
          {!expanded && (
            <input
              className="studio-size"
              aria-label="Editor width"
              type="range"
              min={32}
              max={65}
              value={width}
              onChange={(e) => resize(+e.target.value)}
            />
          )}
          <button aria-pressed={expanded} onClick={() => expand(!expanded)}>
            {expanded ? 'Exit preview' : 'Expand preview'}
          </button>
        </div>
        {preview}
      </section>
    </div>
  );
}
export function localDate(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
