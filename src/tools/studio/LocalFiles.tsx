import { useMemo, useState } from 'react';
import type { ToolComponentProps } from '../../types/tool';
import { Studio, download, useHistory } from './common';

function Logs() {
  const [log, set] = useState(''),
    [query, search] = useState(''),
    [level, filter] = useState(''),
    [error, fail] = useState('');
  const lines = useMemo(
    () =>
      log
        .split(/\r?\n/)
        .filter(
          (line) =>
            line && line.toLowerCase().includes(query.toLowerCase()) && line.toUpperCase().includes(level),
        ),
    [log, query, level],
  );
  return (
    <Studio
      actions={
        <button
          onClick={() => {
            set('');
            search('');
            filter('');
            fail('');
          }}
        >
          Clear
        </button>
      }
      heading={lines.length + ' matching lines'}
      preview={
        <>
          <pre className="studio-scroll" style={{ maxHeight: 500 }}>
            {lines.slice(0, 1000).join('\n')}
          </pre>
          {lines.length > 1000 && <small>Showing the first 1,000 lines. Export includes all matches.</small>}
          <button disabled={!lines.length} onClick={() => download(lines.join('\n'), 'filtered.log')}>
            Export matches
          </button>
        </>
      }
    >
      <label>
        Open text log (5 MiB max)
        <input
          type="file"
          accept=".log,.txt,.jsonl"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
              if (f.size > 5242880) throw Error();
              set(await f.text());
              fail('');
            } catch {
              fail('Choose a readable text file up to 5 MiB.');
            }
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <label>
        Log text
        <textarea rows={8} maxLength={5242880} value={log} onChange={(e) => set(e.target.value)} />
      </label>
      <label>
        Contains
        <input value={query} onChange={(e) => search(e.target.value)} />
      </label>
      <label>
        Severity
        <select value={level} onChange={(e) => filter(e.target.value)}>
          <option value="">All</option>
          {['DEBUG', 'INFO', 'WARN', 'ERROR', 'FATAL'].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
    </Studio>
  );
}

function Forms() {
  const { value: fields, change, actions } = useHistory<{ id: string; label: string; type: string }[]>([]);
  function exportForm() {
    const doc = document.implementation.createHTMLDocument('Worksheet');
    const style = doc.createElement('style');
    style.textContent =
      'body{max-width:40rem;margin:auto;padding:2rem;font:16px system-ui}label{display:block;margin-bottom:1.5rem}input{padding:.5rem;margin:.5rem}';
    doc.head.append(style);
    for (const f of fields) {
      const label = doc.createElement('label'),
        input = doc.createElement('input');
      label.textContent = f.label;
      input.type = f.type;
      label.append(input);
      doc.body.append(label);
    }
    download(
      '<!doctype html><meta charset="utf-8">' + doc.documentElement.outerHTML,
      'worksheet.html',
      'text/html;charset=utf-8',
    );
  }
  return (
    <Studio
      actions={actions}
      preview={
        <>
          {fields.map((f) => (
            <label key={f.id}>
              {f.label}
              <input type={f.type} />
            </label>
          ))}
          <button disabled={!fields.length} onClick={exportForm}>
            Download HTML worksheet
          </button>
          <small>
            Only the blank template is exported. Fill it in locally and print to keep the answers.
          </small>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          change([
            ...fields,
            { id: crypto.randomUUID(), type: String(data.get('type')), label: String(data.get('label')) },
          ]);
          e.currentTarget.reset();
        }}
      >
        <label>
          Field label
          <input name="label" required maxLength={160} />
        </label>
        <label>
          Field type
          <select name="type">
            {['text', 'number', 'date', 'email', 'checkbox'].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <button className="primary">Add field</button>
      </form>
      {fields.map((f) => (
        <div key={f.id} className="studio-row">
          <div>{f.label}</div>
          <button onClick={() => change(fields.filter((item) => item !== f))}>Remove</button>
        </div>
      ))}
    </Studio>
  );
}
export default function LocalFiles({ tool }: ToolComponentProps) {
  return tool.slug === 'log-viewer' ? <Logs /> : <Forms />;
}
